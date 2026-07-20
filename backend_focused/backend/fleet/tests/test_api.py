from datetime import date, timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from fleet.models import MaintenanceRecord, Mechanic, Office, Vehicle

User = get_user_model()


class FleetAPITestCase(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user(
            username="tester",
            password="testpass123",
        )
        cls.office_a = Office.objects.create(name="Austin Depot", city="Austin")
        cls.office_b = Office.objects.create(name="Chicago Central", city="Chicago")

        cls.mechanic_busy = Mechanic.objects.create(
            name="Busy Mech",
            certification_number="CERT-BUSY",
            active=True,
        )
        cls.mechanic_quiet = Mechanic.objects.create(
            name="Quiet Mech",
            certification_number="CERT-QUIET",
            active=True,
        )

        cls.vehicle_a = Vehicle.objects.create(
            vin="VINAAAAAAAAAAAAA1",
            license_plate="AAA-111",
            make="Ford",
            model="F-150",
            year=2020,
            office=cls.office_a,
            active=True,
        )
        cls.vehicle_b = Vehicle.objects.create(
            vin="VINBBBBBBBBBBBBB2",
            license_plate="BBB-222",
            make="Honda",
            model="Civic",
            year=2021,
            office=cls.office_b,
            active=True,
        )
        cls.vehicle_never = Vehicle.objects.create(
            vin="VINCCCCCCCCCCCCC3",
            license_plate="CCC-333",
            make="Toyota",
            model="Corolla",
            year=2019,
            office=cls.office_a,
            active=True,
        )
        cls.vehicle_stale = Vehicle.objects.create(
            vin="VINDDDDDDDDDDDDD4",
            license_plate="DDD-444",
            make="Nissan",
            model="Altima",
            year=2018,
            office=cls.office_a,
            active=True,
        )
        cls.vehicle_inactive = Vehicle.objects.create(
            vin="VINEEEEEEEEEEEEE5",
            license_plate="EEE-555",
            make="Ford",
            model="Escape",
            year=2017,
            office=cls.office_a,
            active=False,
        )

        today = date.today()
        MaintenanceRecord.objects.create(
            vehicle=cls.vehicle_a,
            mechanic=cls.mechanic_busy,
            maintenance_date=today - timedelta(days=30),
            maintenance_type="Oil Change",
            cost=Decimal("100.00"),
            notes="",
        )
        MaintenanceRecord.objects.create(
            vehicle=cls.vehicle_a,
            mechanic=cls.mechanic_busy,
            maintenance_date=today - timedelta(days=10),
            maintenance_type="Brakes",
            cost=Decimal("250.00"),
            notes="",
        )
        MaintenanceRecord.objects.create(
            vehicle=cls.vehicle_b,
            mechanic=cls.mechanic_quiet,
            maintenance_date=today - timedelta(days=5),
            maintenance_type="Tires",
            cost=Decimal("80.00"),
            notes="",
        )
        MaintenanceRecord.objects.create(
            vehicle=cls.vehicle_stale,
            mechanic=cls.mechanic_quiet,
            maintenance_date=today - timedelta(days=400),
            maintenance_type="Inspection",
            cost=Decimal("50.00"),
            notes="stale",
        )

    def setUp(self):
        self.client.force_authenticate(user=self.user)


class AuthAPITests(APITestCase):
    def test_token_login_and_me(self):
        User.objects.create_user(username="demo", password="demo1234")
        token_response = self.client.post(
            "/api/auth/token/",
            {"username": "demo", "password": "demo1234"},
            format="json",
        )
        self.assertEqual(token_response.status_code, status.HTTP_200_OK)
        self.assertIn("access", token_response.data)
        self.assertIn("refresh", token_response.data)

        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {token_response.data['access']}"
        )
        me = self.client.get("/api/auth/me/")
        self.assertEqual(me.status_code, status.HTTP_200_OK)
        self.assertEqual(me.data["username"], "demo")

    def test_protected_endpoint_requires_auth(self):
        response = self.client.get("/api/offices/")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)


class OfficeSummaryAPITests(FleetAPITestCase):
    def test_office_summary_aggregations(self):
        response = self.client.get("/api/offices/summary/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        by_name = {row["name"]: row for row in response.data}

        austin = by_name["Austin Depot"]
        self.assertEqual(austin["active_vehicle_count"], 3)
        self.assertEqual(Decimal(austin["maintenance_cost_last_year"]), Decimal("350.00"))
        self.assertEqual(
            austin["last_maintenance"],
            (date.today() - timedelta(days=10)).isoformat(),
        )

        chicago = by_name["Chicago Central"]
        self.assertEqual(chicago["active_vehicle_count"], 1)
        self.assertEqual(Decimal(chicago["maintenance_cost_last_year"]), Decimal("80.00"))


class VehicleSearchAPITests(FleetAPITestCase):
    def test_filter_by_office_and_active(self):
        response = self.client.get(
            f"/api/vehicles/search/?office={self.office_a.id}&active=true"
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        ids = {row["id"] for row in response.data["results"]}
        self.assertIn(self.vehicle_a.id, ids)
        self.assertIn(self.vehicle_never.id, ids)
        self.assertNotIn(self.vehicle_inactive.id, ids)
        self.assertNotIn(self.vehicle_b.id, ids)

    def test_filter_by_make_and_mechanic_cert(self):
        response = self.client.get(
            "/api/vehicles/search/"
            f"?make=Ford&mechanic_certification_number={self.mechanic_busy.certification_number}"
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        ids = {row["id"] for row in response.data["results"]}
        self.assertEqual(ids, {self.vehicle_a.id})

    def test_invalid_active_returns_400(self):
        response = self.client.get("/api/vehicles/search/?active=maybe")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)


class VehicleDetailsAPITests(FleetAPITestCase):
    def test_details_include_office_and_history_with_mechanics(self):
        response = self.client.get(f"/api/vehicles/{self.vehicle_a.id}/details/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["office"]["id"], self.office_a.id)
        self.assertEqual(len(response.data["maintenance_history"]), 2)
        self.assertIn("mechanic", response.data["maintenance_history"][0])
        dates = [row["maintenance_date"] for row in response.data["maintenance_history"]]
        self.assertEqual(dates, sorted(dates, reverse=True))

    def test_maintenance_history_is_paginated_newest_first(self):
        response = self.client.get(
            f"/api/vehicles/{self.vehicle_a.id}/maintenance-history/"
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 2)
        dates = [row["maintenance_date"] for row in response.data["results"]]
        self.assertEqual(dates, sorted(dates, reverse=True))


class AssignVehicleAPITests(FleetAPITestCase):
    def test_assign_updates_only_office(self):
        response = self.client.post(
            f"/api/vehicles/{self.vehicle_a.id}/assign/",
            {"office": self.office_b.id},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.vehicle_a.refresh_from_db()
        self.assertEqual(self.vehicle_a.office_id, self.office_b.id)
        self.assertEqual(self.vehicle_a.vin, "VINAAAAAAAAAAAAA1")
        self.assertEqual(self.vehicle_a.license_plate, "AAA-111")


class MechanicWorkloadAPITests(FleetAPITestCase):
    def test_workload_ordered_busiest_first_for_current_year(self):
        response = self.client.get("/api/mechanics/workload/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(response.data), 2)

        busy = next(row for row in response.data if row["name"] == "Busy Mech")
        quiet = next(row for row in response.data if row["name"] == "Quiet Mech")
        self.assertEqual(busy["maintenance_count_current_year"], 2)
        self.assertEqual(
            Decimal(busy["total_maintenance_cost_current_year"]),
            Decimal("350.00"),
        )
        # stale record is previous year-ish (400 days ago) — may or may not be current year
        # Quiet has at least the recent tires job in current year
        self.assertGreaterEqual(quiet["maintenance_count_current_year"], 1)

        counts = [row["maintenance_count_current_year"] for row in response.data]
        self.assertEqual(counts, sorted(counts, reverse=True))


class VehiclesNeedingMaintenanceAPITests(FleetAPITestCase):
    def test_includes_never_and_stale_excludes_recent_and_inactive(self):
        response = self.client.get("/api/vehicles/needing-maintenance/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        ids = {row["id"] for row in response.data["results"]}
        self.assertIn(self.vehicle_never.id, ids)
        self.assertIn(self.vehicle_stale.id, ids)
        self.assertNotIn(self.vehicle_a.id, ids)
        self.assertNotIn(self.vehicle_inactive.id, ids)

        # never-maintained appear before dated stale records
        ordered_ids = [row["id"] for row in response.data["results"]]
        self.assertLess(
            ordered_ids.index(self.vehicle_never.id),
            ordered_ids.index(self.vehicle_stale.id),
        )


class DuplicateVehicleCheckAPITests(FleetAPITestCase):
    def test_reports_vin_and_license_plate_conflicts(self):
        response = self.client.post(
            "/api/vehicles/check-duplicates/",
            {
                "vin": self.vehicle_a.vin,
                "license_plate": self.vehicle_a.license_plate,
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(set(response.data["conflicts"]), {"vin", "license_plate"})

    def test_inactive_plate_does_not_conflict(self):
        response = self.client.post(
            "/api/vehicles/check-duplicates/",
            {
                "vin": "BRANDNEWVIN000001",
                "license_plate": self.vehicle_inactive.license_plate,
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["conflicts"], [])

    def test_exclude_id_ignores_self(self):
        response = self.client.post(
            "/api/vehicles/check-duplicates/",
            {
                "vin": self.vehicle_a.vin,
                "license_plate": self.vehicle_a.license_plate,
                "exclude_id": self.vehicle_a.id,
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["conflicts"], [])


class VehicleCRUDValidationAPITests(FleetAPITestCase):
    def test_create_rejects_duplicate_active_license_plate(self):
        response = self.client.post(
            "/api/vehicles/",
            {
                "vin": "NEWINVIN000000001",
                "license_plate": self.vehicle_a.license_plate,
                "make": "Chevy",
                "model": "Malibu",
                "year": 2022,
                "office": self.office_a.id,
                "active": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("license_plate", response.data)
