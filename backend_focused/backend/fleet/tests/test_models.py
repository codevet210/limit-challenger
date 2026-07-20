from datetime import date, timedelta
from decimal import Decimal

from django.db import IntegrityError, transaction
from django.test import TestCase

from fleet.models import MaintenanceRecord, Mechanic, Office, Vehicle


class VehicleConstraintTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.office = Office.objects.create(name="HQ", city="Boston")

    def test_vin_must_be_unique(self):
        Vehicle.objects.create(
            vin="1HGCM82633A004352",
            license_plate="AAA-111",
            make="Honda",
            model="Accord",
            year=2020,
            office=self.office,
            active=True,
        )
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Vehicle.objects.create(
                    vin="1HGCM82633A004352",
                    license_plate="BBB-222",
                    make="Toyota",
                    model="Camry",
                    year=2021,
                    office=self.office,
                    active=True,
                )

    def test_active_license_plate_must_be_unique(self):
        Vehicle.objects.create(
            vin="1HGCM82633A004352",
            license_plate="AAA-111",
            make="Honda",
            model="Accord",
            year=2020,
            office=self.office,
            active=True,
        )
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Vehicle.objects.create(
                    vin="1HGCM82633A004353",
                    license_plate="AAA-111",
                    make="Toyota",
                    model="Camry",
                    year=2021,
                    office=self.office,
                    active=True,
                )

    def test_inactive_vehicle_may_reuse_active_license_plate(self):
        Vehicle.objects.create(
            vin="1HGCM82633A004352",
            license_plate="AAA-111",
            make="Honda",
            model="Accord",
            year=2020,
            office=self.office,
            active=True,
        )
        inactive = Vehicle.objects.create(
            vin="1HGCM82633A004353",
            license_plate="AAA-111",
            make="Toyota",
            model="Camry",
            year=2021,
            office=self.office,
            active=False,
        )
        self.assertFalse(inactive.active)


class MechanicConstraintTests(TestCase):
    def test_certification_number_must_be_unique(self):
        Mechanic.objects.create(
            name="Alex",
            certification_number="CERT-1",
            active=True,
        )
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Mechanic.objects.create(
                    name="Sam",
                    certification_number="CERT-1",
                    active=True,
                )


class MaintenanceRecordRelationTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.office = Office.objects.create(name="HQ", city="Boston")
        cls.mechanic = Mechanic.objects.create(
            name="Alex",
            certification_number="CERT-1",
            active=True,
        )
        cls.vehicle = Vehicle.objects.create(
            vin="1HGCM82633A004352",
            license_plate="AAA-111",
            make="Honda",
            model="Accord",
            year=2020,
            office=cls.office,
            active=True,
        )

    def test_maintenance_record_links_vehicle_and_mechanic(self):
        record = MaintenanceRecord.objects.create(
            vehicle=self.vehicle,
            mechanic=self.mechanic,
            maintenance_date=date.today() - timedelta(days=10),
            maintenance_type="Oil Change",
            cost=Decimal("49.99"),
            notes="ok",
        )
        self.assertEqual(record.vehicle_id, self.vehicle.id)
        self.assertEqual(record.mechanic_id, self.mechanic.id)
        self.assertEqual(self.vehicle.maintenance_records.count(), 1)
