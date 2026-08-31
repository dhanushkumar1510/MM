from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import StudentProfile, Course, Semester, SemesterRecord


User = get_user_model()


class RegisterSerializer(serializers.ModelSerializer):

    password = serializers.CharField(
        write_only=True,
        min_length=8
    )

    full_name = serializers.CharField(
        write_only=True,
        max_length=100
    )

    phone = serializers.CharField(
        write_only=True,
        max_length=20
    )

    course_name = serializers.CharField(
        write_only=True,
        max_length=150
    )

    course_category = serializers.CharField(
        write_only=True,
        max_length=100
    )

    admission_year = serializers.IntegerField(
        write_only=True
    )

    class Meta:
        model = User
        fields = [
            "username",
            "email",
            "password",
            "full_name",
            "phone",
            "course_name",
            "course_category",
            "admission_year",
        ]

    def validate_username(self, value):

        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError(
                "This username is already registered."
            )

        return value

    def validate_email(self, value):

        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError(
                "This email is already registered."
            )

        return value

    def create(self, validated_data):

        full_name = validated_data.pop("full_name")
        phone = validated_data.pop("phone")
        course_name = validated_data.pop("course_name")
        course_category = validated_data.pop("course_category")
        admission_year = validated_data.pop("admission_year")

        # Create Django user
        user = User.objects.create_user(
            username=validated_data["username"],
            email=validated_data["email"],
            password=validated_data["password"],
        )

        # Create student profile
        student_profile = StudentProfile.objects.create(
            user=user,
            full_name=full_name,
            phone=phone,
            course_name=course_name,
            course_category=course_category,
            admission_year=admission_year,
        )

        # Find the selected course
        try:
            course = Course.objects.get(
                course_name=course_name
            )
        except Course.DoesNotExist:
            raise serializers.ValidationError({
                "course_name": "Selected course does not exist in the database."
            })

        # Create semester records
        semesters = Semester.objects.filter(
            course=course
        ).order_by("semester_number")

        for semester in semesters:

            SemesterRecord.objects.create(
                student=student_profile,
                semester=semester
            )

        return user