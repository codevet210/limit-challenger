from datetime import date, timedelta
from decimal import Decimal

from django.db.models import Count, DecimalField, Max, Q, Sum, Value
from django.db.models.functions import Coalesce
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import MaintenanceRecord, Mechanic, Office, Vehicle
from .serializers import (
    MaintenanceRecordSerializer,
    MechanicSerializer,
    OfficeSerializer,
    OfficeSummarySerializer,
    VehicleSerializer,
)


class OfficeViewSet(viewsets.ModelViewSet):
    queryset = Office.objects.all()
    serializer_class = OfficeSerializer

    @action(detail=False, methods=["get"], url_path="summary")
    def summary(self, request):
        """Return each office with active fleet and recent maintenance metrics."""
        one_year_ago = date.today() - timedelta(days=365)

        offices = (
            Office.objects.annotate(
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
            )
            .order_by("name")
        )

        serializer = OfficeSummarySerializer(offices, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class MechanicViewSet(viewsets.ModelViewSet):
    queryset = Mechanic.objects.all()
    serializer_class = MechanicSerializer


class VehicleViewSet(viewsets.ModelViewSet):
    queryset = Vehicle.objects.select_related("office").all()
    serializer_class = VehicleSerializer


class MaintenanceRecordViewSet(viewsets.ModelViewSet):
    queryset = MaintenanceRecord.objects.select_related(
        "vehicle",
        "mechanic",
    ).all()
    serializer_class = MaintenanceRecordSerializer
