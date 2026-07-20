from datetime import date, timedelta
from decimal import Decimal
import random

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from faker import Faker

from fleet.models import MaintenanceRecord, Mechanic, Office, Vehicle

User = get_user_model()

MAINTENANCE_TYPES = [
    "Oil Change",
    "Brake Inspection",
    "Tire Rotation",
    "Battery Replacement",
    "Transmission Service",
    "Engine Diagnostics",
    "Air Filter Replacement",
    "Coolant Flush",
]

VEHICLE_MODELS = {
    "Toyota": ["Camry", "Corolla", "RAV4", "Hilux"],
    "Honda": ["Civic", "Accord", "CR-V", "Pilot"],
    "Ford": ["F-150", "Escape", "Explorer", "Transit"],
    "Chevrolet": ["Silverado", "Malibu", "Equinox", "Tahoe"],
    "Nissan": ["Altima", "Sentra", "Rogue", "Frontier"],
}

OFFICES = [
    ("New York Hub", "New York"),
    ("Chicago Central", "Chicago"),
    ("Austin Depot", "Austin"),
    ("Seattle Yard", "Seattle"),
    ("Miami Base", "Miami"),
]


class Command(BaseCommand):
    help = "Fill the database with dummy fleet data for manual testing."

    def add_arguments(self, parser):
        parser.add_argument(
            "--offices",
            type=int,
            default=5,
            help="Number of offices to create (default: 5).",
        )
        parser.add_argument(
            "--mechanics",
            type=int,
            default=12,
            help="Number of mechanics to create (default: 12).",
        )
        parser.add_argument(
            "--vehicles",
            type=int,
            default=40,
            help="Number of vehicles to create (default: 40).",
        )
        parser.add_argument(
            "--records",
            type=int,
            default=120,
            help="Number of maintenance records to create (default: 120).",
        )
        parser.add_argument(
            "--clear",
            action="store_true",
            help="Delete existing fleet data before seeding.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        fake = Faker()
        Faker.seed(42)
        random.seed(42)

        if options["clear"]:
            self.stdout.write("Clearing existing fleet data...")
            MaintenanceRecord.objects.all().delete()
            Vehicle.objects.all().delete()
            Mechanic.objects.all().delete()
            Office.objects.all().delete()

        self._ensure_demo_user()
        offices = self._create_offices(fake, options["offices"])
        mechanics = self._create_mechanics(fake, options["mechanics"])
        vehicles = self._create_vehicles(fake, offices, options["vehicles"])
        records = self._create_maintenance_records(
            fake,
            vehicles,
            mechanics,
            options["records"],
        )

        self.stdout.write(
            self.style.SUCCESS(
                "Seeded "
                f"{len(offices)} offices, "
                f"{len(mechanics)} mechanics, "
                f"{len(vehicles)} vehicles, "
                f"{len(records)} maintenance records. "
                "Demo login: demo / demo1234"
            )
        )

    def _ensure_demo_user(self) -> None:
        user, created = User.objects.get_or_create(
            username="demo",
            defaults={
                "email": "demo@fleettrack.local",
                "first_name": "Demo",
                "last_name": "Operator",
            },
        )
        user.set_password("demo1234")
        user.is_staff = True
        user.save()
        if created:
            self.stdout.write("Created demo user (demo / demo1234)")
        else:
            self.stdout.write("Updated demo user password (demo / demo1234)")

    def _create_offices(self, fake: Faker, count: int) -> list[Office]:
        offices = []
        for index in range(count):
            if index < len(OFFICES):
                name, city = OFFICES[index]
            else:
                city = fake.city()
                name = f"{city} Office {index + 1}"
            offices.append(Office(name=name, city=city))
        return Office.objects.bulk_create(offices)

    def _create_mechanics(self, fake: Faker, count: int) -> list[Mechanic]:
        mechanics = []
        for index in range(count):
            mechanics.append(
                Mechanic(
                    name=fake.name(),
                    certification_number=f"CERT-{index + 1:04d}",
                    active=random.random() > 0.15,
                )
            )
        return Mechanic.objects.bulk_create(mechanics)

    def _create_vehicles(
        self,
        fake: Faker,
        offices: list[Office],
        count: int,
    ) -> list[Vehicle]:
        vehicles = []
        used_plates: set[str] = set()
        used_vins: set[str] = set()

        for index in range(count):
            make = random.choice(list(VEHICLE_MODELS))
            model = random.choice(VEHICLE_MODELS[make])
            # First few stay active and without maintenance records later.
            active = True if index < 3 else random.random() > 0.2

            while True:
                plate = f"{fake.bothify(text='???-####', letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ')}"
                if not active or plate not in used_plates:
                    break
            if active:
                used_plates.add(plate)

            while True:
                vin = fake.bothify(
                    text="?????????????????",
                    letters="ABCDEFGHJKLMNPRSTUVWXYZ0123456789",
                )[:17]
                if vin not in used_vins:
                    used_vins.add(vin)
                    break

            vehicles.append(
                Vehicle(
                    vin=vin,
                    license_plate=plate,
                    make=make,
                    model=model,
                    year=random.randint(2015, 2026),
                    office=random.choice(offices),
                    active=active,
                )
            )

        return Vehicle.objects.bulk_create(vehicles)

    def _create_maintenance_records(
        self,
        fake: Faker,
        vehicles: list[Vehicle],
        mechanics: list[Mechanic],
        count: int,
    ) -> list[MaintenanceRecord]:
        active_mechanics = [m for m in mechanics if m.active] or mechanics
        # Leave some vehicles without records (needing-maintenance cases).
        serviceable = vehicles[3:] if len(vehicles) > 3 else vehicles
        today = date.today()
        records = []

        for _ in range(count):
            vehicle = random.choice(serviceable)
            days_ago = random.randint(0, 900)
            records.append(
                MaintenanceRecord(
                    vehicle=vehicle,
                    mechanic=random.choice(active_mechanics),
                    maintenance_date=today - timedelta(days=days_ago),
                    maintenance_type=random.choice(MAINTENANCE_TYPES),
                    cost=Decimal(str(round(random.uniform(40, 1200), 2))),
                    notes=fake.sentence() if random.random() > 0.4 else "",
                )
            )

        # Guarantee at least one stale maintenance (>365 days) on an active vehicle.
        if serviceable:
            records.append(
                MaintenanceRecord(
                    vehicle=serviceable[0],
                    mechanic=active_mechanics[0],
                    maintenance_date=today - timedelta(days=400),
                    maintenance_type="Annual Inspection",
                    cost=Decimal("150.00"),
                    notes="Seeded stale record for needing-maintenance tests.",
                )
            )

        return MaintenanceRecord.objects.bulk_create(records)
