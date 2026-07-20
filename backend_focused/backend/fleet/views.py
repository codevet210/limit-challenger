from datetime import date, timedelta
from decimal import Decimal

from django.db.models import Count, DecimalField, F, Max, Prefetch, Q, Sum, Value
from django.db.models.functions import Coalesce
from django.utils.dateparse import parse_date
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from .models import MaintenanceRecord, Mechanic, Office, Vehicle
from .serializers import (
    AssignVehicleSerializer,
    DuplicateVehicleCheckSerializer,
    MaintenanceHistorySerializer,
    MaintenanceRecordSerializer,
    MechanicSerializer,
    MechanicWorkloadSerializer,
    OfficeSerializer,
    OfficeSummarySerializer,
    VehicleDetailSerializer,
    VehicleNeedingMaintenanceSerializer,
    VehicleSerializer,
)

def _parse_bool(value: str) -> bool:
    normalized = value.strip().lower()
    if normalized in {"true", "1", "yes"}:
        return True
    if normalized in {"false", "0", "no"}:
        return False
    raise ValidationError({"active": "Must be a boolean value (true/false)."})


def _parse_query_date(value: str, field_name: str) -> date:
    parsed = parse_date(value)
    if parsed is None:
        raise ValidationError({field_name: "Invalid date. Use YYYY-MM-DD."})
    return parsed


class OfficeViewSet(viewsets.ModelViewSet):
    queryset = Office.objects.all()
    serializer_class = OfficeSerializer

    @action(detail=False, methods=["get"], url_path="summary")
    def summary(self, request):
        """Return each office with active fleet and recent maintenance metrics."""
        one_year_ago = date.today() - timedelta(days=365)

        offices = Office.objects.annotate(
            active_vehicle_count=Count(
                "vehicles",
                filter=Q(vehicles__active=True),
                distinct=True,
            ),
            maintenance_cost_last_year=Coalesce(
                Sum(
                    "vehicles__maintenance_records__cost",
                    filter=Q(
                        vehicles__maintenance_records__maintenance_date__gte=one_year_ago
                    ),
                ),
                Value(Decimal("0.00")),
                output_field=DecimalField(max_digits=12, decimal_places=2),
            ),
            last_maintenance=Max("vehicles__maintenance_records__maintenance_date"),
        ).order_by("name")

        serializer = OfficeSummarySerializer(offices, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class MechanicViewSet(viewsets.ModelViewSet):
    queryset = Mechanic.objects.all()
    serializer_class = MechanicSerializer

    @action(detail=False, methods=["get"], url_path="workload")
    def workload(self, request):
        """
        Rank mechanics by current-year maintenance volume (busiest first).
        """
        year_start = date(date.today().year, 1, 1)
        mechanics = (
            Mechanic.objects.annotate(
                maintenance_count_current_year=Count(
                    "maintenance_records",
                    filter=Q(maintenance_records__maintenance_date__gte=year_start),
                ),
                total_maintenance_cost_current_year=Coalesce(
                    Sum(
                        "maintenance_records__cost",
                        filter=Q(
                            maintenance_records__maintenance_date__gte=year_start
                        ),
                    ),
                    Value(Decimal("0.00")),
                    output_field=DecimalField(max_digits=12, decimal_places=2),
                ),
            )
            .order_by(
                "-maintenance_count_current_year",
                "-total_maintenance_cost_current_year",
                "name",
            )
        )
        serializer = MechanicWorkloadSerializer(mechanics, many=True)
        return Response(serializer.data)


class VehicleViewSet(viewsets.ModelViewSet):
    queryset = Vehicle.objects.select_related("office").all()
    serializer_class = VehicleSerializer

    def get_detail_queryset(self):
        """Vehicle detail with office and ordered maintenance history + mechanics."""
        history_qs = MaintenanceRecord.objects.select_related("mechanic").order_by(
            "-maintenance_date",
            "-id",
        )
        return Vehicle.objects.select_related("office").prefetch_related(
            Prefetch("maintenance_records", queryset=history_qs)
        )

    @action(detail=True, methods=["get"], url_path="details")
    def details(self, request, pk=None):
        vehicle = self.get_detail_queryset().filter(pk=pk).first()
        if vehicle is None:
            return Response(
                {"detail": "Not found."},
                status=status.HTTP_404_NOT_FOUND,
            )
        serializer = VehicleDetailSerializer(vehicle)
        return Response(serializer.data)

    @action(detail=True, methods=["get"], url_path="maintenance-history")
    def maintenance_history(self, request, pk=None):
        if not Vehicle.objects.filter(pk=pk).exists():
            return Response(
                {"detail": "Not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        queryset = (
            MaintenanceRecord.objects.filter(vehicle_id=pk)
            .select_related("mechanic")
            .order_by("-maintenance_date", "-id")
        )
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = MaintenanceHistorySerializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = MaintenanceHistorySerializer(queryset, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=["post"], url_path="assign")
    def assign(self, request, pk=None):
        """Move a vehicle to another office; only the office assignment is updated."""
        vehicle = self.get_queryset().filter(pk=pk).first()
        if vehicle is None:
            return Response(
                {"detail": "Not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = AssignVehicleSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        vehicle.office = serializer.validated_data["office"]
        vehicle.save(update_fields=["office"])
        return Response(VehicleSerializer(vehicle).data)

    @action(detail=False, methods=["post"], url_path="check-duplicates")
    def check_duplicates(self, request):
        """
        Given VIN and license plate, return which fields conflict with
        an existing vehicle. License plate conflicts only against active vehicles.
        """
        serializer = DuplicateVehicleCheckSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        vin = serializer.validated_data["vin"]
        license_plate = serializer.validated_data["license_plate"]
        exclude_id = serializer.validated_data.get("exclude_id")

        vin_qs = Vehicle.objects.filter(vin__iexact=vin)
        plate_qs = Vehicle.objects.filter(
            license_plate__iexact=license_plate,
            active=True,
        )
        if exclude_id is not None:
            vin_qs = vin_qs.exclude(pk=exclude_id)
            plate_qs = plate_qs.exclude(pk=exclude_id)

        conflicts = []
        if vin_qs.exists():
            conflicts.append("vin")
        if plate_qs.exists():
            conflicts.append("license_plate")

        return Response({"conflicts": conflicts})

    @action(detail=False, methods=["get"], url_path="needing-maintenance")
    def needing_maintenance(self, request):
        """
        Active vehicles with no maintenance, or last maintenance older than 365 days.
        Ordered by oldest last-maintenance first (never maintained first).
        """
        cutoff = date.today() - timedelta(days=365)
        queryset = (
            Vehicle.objects.filter(active=True)
            .select_related("office")
            .annotate(last_maintenance=Max("maintenance_records__maintenance_date"))
            .filter(Q(last_maintenance__isnull=True) | Q(last_maintenance__lt=cutoff))
            .order_by(F("last_maintenance").asc(nulls_first=True), "id")
        )

        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = VehicleNeedingMaintenanceSerializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = VehicleNeedingMaintenanceSerializer(queryset, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=["get"], url_path="search")
    def search(self, request):
        """
        Search vehicles with optional filters:
        office, active, make, model,
        maintenance_date_from, maintenance_date_to,
        mechanic_certification_number
        """
        queryset = self.filter_search_queryset(self.get_queryset(), request.query_params)
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

    def filter_search_queryset(self, queryset, params):
        office = params.get("office")
        if office is not None and office != "":
            if not str(office).isdigit():
                raise ValidationError({"office": "Must be a numeric office id."})
            queryset = queryset.filter(office_id=int(office))

        active = params.get("active")
        if active is not None and active != "":
            queryset = queryset.filter(active=_parse_bool(active))

        make = params.get("make")
        if make:
            queryset = queryset.filter(make__iexact=make)

        model = params.get("model")
        if model:
            queryset = queryset.filter(model__iexact=model)

        date_from_raw = params.get("maintenance_date_from")
        date_to_raw = params.get("maintenance_date_to")
        cert = params.get("mechanic_certification_number")

        date_from = (
            _parse_query_date(date_from_raw, "maintenance_date_from")
            if date_from_raw
            else None
        )
        date_to = (
            _parse_query_date(date_to_raw, "maintenance_date_to")
            if date_to_raw
            else None
        )
        if date_from and date_to and date_from > date_to:
            raise ValidationError(
                {"maintenance_date_from": "Must be on or before maintenance_date_to."}
            )

        maintenance_filters = Q()
        if date_from:
            maintenance_filters &= Q(
                maintenance_records__maintenance_date__gte=date_from
            )
        if date_to:
            maintenance_filters &= Q(
                maintenance_records__maintenance_date__lte=date_to
            )
        if cert:
            maintenance_filters &= Q(
                maintenance_records__mechanic__certification_number__iexact=cert
            )

        if maintenance_filters:
            queryset = queryset.filter(maintenance_filters).distinct()

        return queryset


class MaintenanceRecordViewSet(viewsets.ModelViewSet):
    queryset = MaintenanceRecord.objects.select_related(
        "vehicle",
        "mechanic",
    ).all()
    serializer_class = MaintenanceRecordSerializer
