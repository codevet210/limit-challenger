from rest_framework import serializers
from rest_framework.validators import UniqueValidator

from .models import MaintenanceRecord, Mechanic, Office, Vehicle


class OfficeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Office
        fields = ["id", "name", "city"]


class MechanicSerializer(serializers.ModelSerializer):
    class Meta:
        model = Mechanic
        fields = ["id", "name", "certification_number", "active"]


class VehicleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Vehicle
        fields = [
            "id",
            "vin",
            "license_plate",
            "make",
            "model",
            "year",
            "office",
            "active",
        ]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # DRF maps UniqueConstraint(condition=active=True) to UniqueValidator on a
        # filtered queryset, which incorrectly blocks inactive vehicles from
        # reusing an active plate. Enforce the rule in validate() instead.
        self.fields["license_plate"].validators = [
            validator
            for validator in self.fields["license_plate"].validators
            if not isinstance(validator, UniqueValidator)
        ]

    def validate(self, attrs):
        attrs = super().validate(attrs)
        license_plate = attrs.get(
            "license_plate",
            getattr(self.instance, "license_plate", None),
        )
        active = attrs.get("active", getattr(self.instance, "active", True))

        if active and license_plate:
            qs = Vehicle.objects.filter(license_plate=license_plate, active=True)
            if self.instance is not None:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError(
                    {
                        "license_plate": (
                            "An active vehicle with this license plate already exists."
                        )
                    }
                )
        return attrs


class MaintenanceRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = MaintenanceRecord
        fields = [
            "id",
            "vehicle",
            "mechanic",
            "maintenance_date",
            "maintenance_type",
            "cost",
            "notes",
        ]


class OfficeSummarySerializer(serializers.Serializer):
    name = serializers.CharField()
    city = serializers.CharField()
    active_vehicle_count = serializers.IntegerField()
    maintenance_cost_last_year = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
    )
    last_maintenance = serializers.DateField(allow_null=True)


class MaintenanceHistorySerializer(serializers.ModelSerializer):
    mechanic = MechanicSerializer(read_only=True)

    class Meta:
        model = MaintenanceRecord
        fields = [
            "id",
            "maintenance_date",
            "maintenance_type",
            "cost",
            "notes",
            "mechanic",
        ]


class VehicleDetailSerializer(serializers.ModelSerializer):
    office = OfficeSerializer(read_only=True)
    maintenance_history = MaintenanceHistorySerializer(
        source="maintenance_records",
        many=True,
        read_only=True,
    )

    class Meta:
        model = Vehicle
        fields = [
            "id",
            "vin",
            "license_plate",
            "make",
            "model",
            "year",
            "active",
            "office",
            "maintenance_history",
        ]


class AssignVehicleSerializer(serializers.Serializer):
    office = serializers.PrimaryKeyRelatedField(queryset=Office.objects.all())


class MechanicWorkloadSerializer(serializers.Serializer):
    name = serializers.CharField()
    maintenance_count_current_year = serializers.IntegerField()
    total_maintenance_cost_current_year = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
    )


class VehicleNeedingMaintenanceSerializer(serializers.ModelSerializer):
    last_maintenance = serializers.DateField(allow_null=True, read_only=True)

    class Meta:
        model = Vehicle
        fields = [
            "id",
            "vin",
            "license_plate",
            "make",
            "model",
            "year",
            "office",
            "active",
            "last_maintenance",
        ]


class DuplicateVehicleCheckSerializer(serializers.Serializer):
    vin = serializers.CharField(max_length=17)
    license_plate = serializers.CharField(max_length=20)
    # Optional: ignore this vehicle when checking (useful for updates).
    exclude_id = serializers.IntegerField(required=False, allow_null=True)
