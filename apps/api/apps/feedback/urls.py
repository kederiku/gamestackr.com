from django.urls import path

from .views import ContactMessageCreateView, FeedbackFormTokenView, ReportCreateView

app_name = "feedback"

urlpatterns = [
    path("feedback/form-token/", FeedbackFormTokenView.as_view(), name="form-token"),
    path("feedback/contact/", ContactMessageCreateView.as_view(), name="contact"),
    path("feedback/reports/", ReportCreateView.as_view(), name="reports"),
]
