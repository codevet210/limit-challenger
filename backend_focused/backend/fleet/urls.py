from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    MaintenanceRecordViewSet,
    MechanicViewSet,
    OfficeViewSet,
    VehicleViewSet,
)

router = DefaultRouter()
router.register("offices", OfficeViewSet)
router.register("mechanics", MechanicViewSet)
router.register("vehicles", VehicleViewSet)
router.register("maintenance-records", MaintenanceRecordViewSet)

urlpatterns = [
    path("", include(router.urls)),
]
