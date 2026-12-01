from django.http import JsonResponse
from django.contrib.auth import authenticate, login, get_user_model
from django.utils import timezone
from django.db import transaction

from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status

from .serializers import RegisterSerializer

from .models import (
    StudentProfile,
    Course,
    Semester,
    SemesterRecord,
    Subject,
    InternalDefinition,
    InternalExam,
    ExternalExam,
    ExamAttempt,
)
import logging

logger = logging.getLogger(__name__)

User = get_user_model()


# =========================================================
# API TEST
# =========================================================

def api_test(request):

    return JsonResponse({
        "success": True,
        "message": "Memorable Marks Django API is working!"
    })


# =========================================================
# REGISTER
# =========================================================

@api_view(["POST"])
def register(request):
    try:
        logger.info("Registration request received")

        serializer = RegisterSerializer(data=request.data)

        if not serializer.is_valid():
            logger.warning(
                "Registration validation failed: %s",
                serializer.errors
            )

            return Response(
                {
                    "success": False,
                    "errors": serializer.errors
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        user = serializer.save()

        return Response(
            {
                "success": True,
                "message": "Account created successfully.",
                "user": {
                    "id": user.id,
                    "username": user.username,
                    "email": user.email,
                }
            },
            status=status.HTTP_201_CREATED
        )

    except Exception:
        logger.exception("MEMORABLE MARKS REGISTRATION ERROR")
        raise
# =========================================================
# LOGIN
# =========================================================

@api_view(["POST"])
def login_user(request):

    identifier = request.data.get("username")
    password = request.data.get("password")

    if not identifier or not password:

        return Response(
            {
                "success": False,
                "message": (
                    "Email/username and password are required."
                )
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    user = None

    # -----------------------------------------------------
    # LOGIN USING EMAIL
    # -----------------------------------------------------

    try:

        user_obj = User.objects.get(
            email=identifier
        )

        user = authenticate(
            request,
            username=user_obj.username,
            password=password
        )

    except User.DoesNotExist:

        # -------------------------------------------------
        # LOGIN USING USERNAME
        # -------------------------------------------------

        user = authenticate(
            request,
            username=identifier,
            password=password
        )

    # -----------------------------------------------------
    # INVALID LOGIN
    # -----------------------------------------------------

    if user is None:

        return Response(
            {
                "success": False,
                "message": (
                    "Invalid email/username or password."
                )
            },
            status=status.HTTP_401_UNAUTHORIZED
        )

    login(
        request,
        user
    )

    # -----------------------------------------------------
    # STUDENT PROFILE
    # -----------------------------------------------------

    try:

        profile = StudentProfile.objects.get(
            user=user
        )

        profile_data = {
            "full_name": profile.full_name,
            "phone": profile.phone,
            "course_name": profile.course_name,
            "course_category": profile.course_category,
            "admission_year": profile.admission_year,
        }

    except StudentProfile.DoesNotExist:

        profile_data = {
            "full_name": "",
            "phone": "",
            "course_name": "",
            "course_category": "",
            "admission_year": None,
        }

    return Response(
        {
            "success": True,
            "message": "Login successful.",
            "user": {
                "id": user.id,
                "username": user.username,
                "email": user.email,
                **profile_data,
            }
        },
        status=status.HTTP_200_OK
    )


# =========================================================
# GET STUDENT PROFILE
# =========================================================

@api_view(["GET"])
def student_profile(request, user_id):

    try:

        user = User.objects.get(
            id=user_id
        )

        profile = StudentProfile.objects.get(
            user=user
        )

    except User.DoesNotExist:

        return Response(
            {
                "success": False,
                "message": "User not found."
            },
            status=status.HTTP_404_NOT_FOUND
        )

    except StudentProfile.DoesNotExist:

        return Response(
            {
                "success": False,
                "message": "Student profile not found."
            },
            status=status.HTTP_404_NOT_FOUND
        )

    return Response(
        {
            "success": True,
            "user": {
                "id": user.id,
                "username": user.username,
                "email": user.email,

                "full_name":
                    profile.full_name,

                "phone":
                    profile.phone,

                "course_name":
                    profile.course_name,

                "course_category":
                    profile.course_category,

                "admission_year":
                    profile.admission_year,

                "course_completed_at":
                    profile.course_completed_at,

                "course_edit_deadline":
                    profile.course_edit_deadline,

                "course_locked":
                    profile.course_locked,
            }
        },
        status=status.HTTP_200_OK
    )


# =========================================================
# HELPER
# =========================================================

def get_semester_record(
    user_id,
    semester_number
):

    profile = StudentProfile.objects.get(
        user_id=user_id
    )

    semester = Semester.objects.get(
        semester_number=semester_number,
        course__course_name=profile.course_name
    )

    record = SemesterRecord.objects.get(
        student=profile,
        semester=semester
    )

    return profile, semester, record


# =========================================================
# CHECK FULL COURSE LOCK
# =========================================================

def refresh_course_lock(profile):

    if (
        profile.course_edit_deadline
        and timezone.now() >= profile.course_edit_deadline
    ):

        if not profile.course_locked:

            profile.course_locked = True

            profile.save(
                update_fields=[
                    "course_locked"
                ]
            )

        return True

    return profile.course_locked


# =========================================================
# CHECK WHETHER A MARK IS FILLED
#
# Allowed:
# 45
# -
# N/A
# Nil
#
# Blank is NOT allowed.
# =========================================================

def mark_is_filled(mark):

    if mark is None:
        return False

    value = str(mark).strip()

    if value == "":
        return False

    return True


# =========================================================
# CHECK WHETHER A SEMESTER IS COMPLETELY FILLED
#
# Every subject must have:
#
# 1. Every internal mark
# 2. External mark
#
# "-" / "N/A" / "Nil" are accepted as filled values.
# =========================================================

def semester_marks_are_complete(record):

    subjects = list(
        Subject.objects.filter(
            semester_record=record
        ).order_by("id")
    )

    if not subjects:
        return False

    definitions = list(
        InternalDefinition.objects.filter(
            semester_record=record
        ).order_by("internal_number")
    )

    if not definitions:
        return False

    for subject in subjects:

        # -------------------------------------------------
        # INTERNALS
        # -------------------------------------------------

        for definition in definitions:

            try:

                exam = InternalExam.objects.get(
                    subject=subject,
                    internal=definition
                )

            except InternalExam.DoesNotExist:

                return False

            if not mark_is_filled(
                exam.obtained_mark
            ):
                return False

        # -------------------------------------------------
        # EXTERNAL
        # -------------------------------------------------

        try:

            external = ExternalExam.objects.get(
                subject=subject
            )

        except ExternalExam.DoesNotExist:

            return False

        if not mark_is_filled(
            external.obtained_mark
        ):
            return False

    return True


# =========================================================
# GET SEMESTER STATUS
#
# IMPORTANT:
# No 15-day countdown here.
# =========================================================

@api_view(["GET"])
def semester_status(
    request,
    user_id,
    semester_number
):

    try:

        profile, semester, record = (
            get_semester_record(
                user_id,
                semester_number
            )
        )

    except StudentProfile.DoesNotExist:

        return Response(
            {
                "success": False,
                "message": "Student profile not found."
            },
            status=status.HTTP_404_NOT_FOUND
        )

    except Semester.DoesNotExist:

        return Response(
            {
                "success": False,
                "message": "Semester not found."
            },
            status=status.HTTP_404_NOT_FOUND
        )

    except SemesterRecord.DoesNotExist:

        return Response(
            {
                "success": False,
                "message": "Semester record not found."
            },
            status=status.HTTP_404_NOT_FOUND
        )

    course_locked = refresh_course_lock(
        profile
    )

    return Response(
        {
            "success": True,
            "semester": semester_number,

            "completed":
                record.completed_at is not None,

            # Individual semester is NOT locked
            # by a 15-day timer.
            "locked":
                course_locked,

            "completed_at":
                record.completed_at,

            # Always null for individual semester.
            "edit_deadline":
                None,

            "remaining_seconds":
                None,

            # Course-wide status
            "course_completed_at":
                profile.course_completed_at,

            "course_edit_deadline":
                profile.course_edit_deadline,

            "course_locked":
                course_locked,
        },
        status=status.HTTP_200_OK
    )


# =========================================================
# GET SEMESTER DATA
# =========================================================

@api_view(["GET"])
def get_semester(
    request,
    user_id,
    semester_number
):

    try:

        profile, semester, record = (
            get_semester_record(
                user_id,
                semester_number
            )
        )

    except StudentProfile.DoesNotExist:

        return Response(
            {
                "success": False,
                "message": "Student profile not found."
            },
            status=status.HTTP_404_NOT_FOUND
        )

    except Semester.DoesNotExist:

        return Response(
            {
                "success": False,
                "message": "Semester not found."
            },
            status=status.HTTP_404_NOT_FOUND
        )

    except SemesterRecord.DoesNotExist:

        return Response(
            {
                "success": False,
                "message": "Semester record not found."
            },
            status=status.HTTP_404_NOT_FOUND
        )

    course_locked = refresh_course_lock(
        profile
    )

    # -----------------------------------------------------
    # INTERNAL DEFINITIONS
    # -----------------------------------------------------

    internal_definitions = (
        InternalDefinition.objects
        .filter(
            semester_record=record
        )
        .order_by(
            "internal_number"
        )
    )

    internal_maximums = [
        float(item.maximum_mark)
        for item in internal_definitions
    ]

    # -----------------------------------------------------
    # SUBJECTS
    # -----------------------------------------------------

    subjects_data = []

    subjects = (
        Subject.objects
        .filter(
            semester_record=record
        )
        .order_by("id")
    )

    for subject in subjects:

        internals = []

        internal_marks = (
            InternalExam.objects
            .filter(
                subject=subject
            )
            .select_related(
                "internal"
            )
            .order_by(
                "internal__internal_number"
            )
        )

        for exam in internal_marks:

            internals.append(
                {
                    "number":
                        exam.internal.internal_number,

                    "mark":
                        exam.obtained_mark,

                    "maximum":
                        float(
                            exam.internal.maximum_mark
                        ),
                }
            )

        # -------------------------------------------------
        # EXTERNAL
        # -------------------------------------------------

        external_data = {
            "maximum": None,
            "mark": None,
        }

        try:

            external = ExternalExam.objects.get(
                subject=subject
            )

            external_data = {
                "maximum":
                    float(
                        external.maximum_mark
                    ),

                "mark":
                    external.obtained_mark,
            }

        except ExternalExam.DoesNotExist:

            pass

        # -------------------------------------------------
        # ATTEMPTS
        # -------------------------------------------------

        attempts_data = []

        attempts = (
            ExamAttempt.objects
            .filter(
                subject=subject
            )
            .order_by(
                "attempt_number"
            )
        )

        for attempt in attempts:

            attempts_data.append(
                {
                    "attempt_number":
                        attempt.attempt_number,

                    "status":
                        attempt.attempt_status,

                    "exam_date":
                        attempt.exam_date,
                }
            )

        subjects_data.append(
            {
                "id":
                    subject.id,

                "subject_name":
                    subject.subject_name,

                "internals":
                    internals,

                "external":
                    external_data,

                "attempts":
                    attempts_data,
            }
        )

    return Response(
        {
            "success": True,

            "semester":
                semester_number,

            "internal_count":
                len(internal_maximums),

            "internal_maximums":
                internal_maximums,

            "subjects":
                subjects_data,

            "completed":
                record.completed_at is not None,

            "locked":
                course_locked,

            "completed_at":
                record.completed_at,

            # No semester deadline.
            "edit_deadline":
                None,

            "remaining_seconds":
                None,

            # Course-wide values
            "course_completed_at":
                profile.course_completed_at,

            "course_edit_deadline":
                profile.course_edit_deadline,

            "course_locked":
                course_locked,
        },
        status=status.HTTP_200_OK
    )


# =========================================================
# SAVE SEMESTER
# =========================================================

@api_view(["POST"])
@transaction.atomic
def save_semester(
    request,
    user_id,
    semester_number
):

    try:

        profile, semester, record = (
            get_semester_record(
                user_id,
                semester_number
            )
        )

    except StudentProfile.DoesNotExist:

        return Response(
            {
                "success": False,
                "message": "Student profile not found."
            },
            status=status.HTTP_404_NOT_FOUND
        )

    except Semester.DoesNotExist:

        return Response(
            {
                "success": False,
                "message": "Semester not found."
            },
            status=status.HTTP_404_NOT_FOUND
        )

    except SemesterRecord.DoesNotExist:

        return Response(
            {
                "success": False,
                "message": "Semester record not found."
            },
            status=status.HTTP_404_NOT_FOUND
        )

    # -----------------------------------------------------
    # COURSE-WIDE LOCK
    # -----------------------------------------------------

    if refresh_course_lock(profile):

        return Response(
            {
                "success": False,
                "message": (
                    "The 15-day editing period has ended. "
                    "Your Memory Book is locked."
                )
            },
            status=status.HTTP_403_FORBIDDEN
        )

    # -----------------------------------------------------
    # REQUEST DATA
    # -----------------------------------------------------

    subjects_data = request.data.get(
        "subjects",
        []
    )

    internal_maximums = request.data.get(
        "internalMaximums",
        []
    )

    if not isinstance(
        subjects_data,
        list
    ):

        return Response(
            {
                "success": False,
                "message": "Subjects must be a list."
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    if not isinstance(
        internal_maximums,
        list
    ):

        return Response(
            {
                "success": False,
                "message": (
                    "Internal maximums must be a list."
                )
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    # =====================================================
    # SAVE INTERNAL DEFINITIONS
    # =====================================================

    existing_definitions = {
        item.internal_number: item
        for item in InternalDefinition.objects.filter(
            semester_record=record
        )
    }

    for index, maximum in enumerate(
        internal_maximums,
        start=1
    ):

        try:

            maximum_value = float(
                maximum
            )

        except (
            TypeError,
            ValueError
        ):

            return Response(
                {
                    "success": False,
                    "message": (
                        "Invalid internal maximum mark."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        if maximum_value <= 0:

            return Response(
                {
                    "success": False,
                    "message": (
                        "Internal maximum must "
                        "be greater than zero."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        definition = existing_definitions.get(
            index
        )

        if definition:

            definition.maximum_mark = (
                maximum_value
            )

            definition.save(
                update_fields=[
                    "maximum_mark"
                ]
            )

        else:

            InternalDefinition.objects.create(
                semester_record=record,
                internal_number=index,
                maximum_mark=maximum_value
            )

    # -----------------------------------------------------
    # REMOVE OLD DEFINITIONS
    # -----------------------------------------------------

    InternalDefinition.objects.filter(
        semester_record=record,
        internal_number__gt=len(
            internal_maximums
        )
    ).delete()

    # =====================================================
    # SAVE SUBJECTS
    # =====================================================

    existing_subject_ids = []

    for subject_data in subjects_data:

        if not isinstance(
            subject_data,
            dict
        ):
            continue

        subject_name = (
            subject_data.get(
                "subject_name"
            )
            or subject_data.get(
                "subjectName"
            )
            or ""
        ).strip()

        if not subject_name:
            continue

        subject_id = subject_data.get(
            "id"
        )

        subject = None

        if subject_id:

            try:

                subject = Subject.objects.get(
                    id=subject_id,
                    semester_record=record
                )

            except Subject.DoesNotExist:

                subject = None

        if subject:

            subject.subject_name = (
                subject_name
            )

            subject.save(
                update_fields=[
                    "subject_name"
                ]
            )

        else:

            subject = Subject.objects.create(
                semester_record=record,
                subject_name=subject_name
            )

        existing_subject_ids.append(
            subject.id
        )

        # =================================================
        # INTERNAL MARKS
        # =================================================

        internals = subject_data.get(
            "internals",
            []
        )

        if isinstance(
            internals,
            list
        ):

            for index in range(
                len(internal_maximums)
            ):

                definition = (
                    InternalDefinition.objects
                    .filter(
                        semester_record=record,
                        internal_number=index + 1
                    )
                    .first()
                )

                if not definition:
                    continue

                mark = None

                if index < len(internals):

                    internal_data = (
                        internals[index]
                    )

                    if isinstance(
                        internal_data,
                        dict
                    ):

                        mark = internal_data.get(
                            "mark"
                        )

                    else:

                        mark = internal_data

                if mark is not None:

                    mark = str(
                        mark
                    ).strip()

                    if mark == "":
                        mark = None

                InternalExam.objects.update_or_create(
                    subject=subject,
                    internal=definition,
                    defaults={
                        "obtained_mark": mark
                    }
                )

        # =================================================
        # EXTERNAL MARK
        # =================================================

        external_data = subject_data.get(
            "external",
            {}
        )

        if isinstance(
            external_data,
            dict
        ):

            external_maximum = (
                external_data.get(
                    "maximum"
                )
            )

            external_mark = (
                external_data.get(
                    "mark"
                )
            )

            if (
                external_maximum is not None
                and
                str(
                    external_maximum
                ).strip() != ""
            ):

                try:

                    external_maximum_value = (
                        float(
                            external_maximum
                        )
                    )

                    if external_maximum_value > 0:

                        ExternalExam.objects.update_or_create(
                            subject=subject,
                            defaults={
                                "maximum_mark":
                                    external_maximum_value,

                                "obtained_mark":
                                    (
                                        None
                                        if external_mark is None
                                        else str(
                                            external_mark
                                        ).strip()
                                    )
                            }
                        )

                except (
                    TypeError,
                    ValueError
                ):

                    pass

        # =================================================
        # EXAM ATTEMPTS
        # =================================================

        attempts_data = subject_data.get(
            "attempts",
            []
        )

        if isinstance(
            attempts_data,
            list
        ):

            for attempt_data in attempts_data:

                if not isinstance(
                    attempt_data,
                    dict
                ):
                    continue

                attempt_number = (
                    attempt_data.get(
                        "attempt_number"
                    )
                    or attempt_data.get(
                        "attemptNumber"
                    )
                )

                if not attempt_number:
                    continue

                try:

                    attempt_number = int(
                        attempt_number
                    )

                except (
                    TypeError,
                    ValueError
                ):

                    continue

                attempt_status = (
                    attempt_data.get(
                        "status"
                    )
                    or attempt_data.get(
                        "attempt_status"
                    )
                    or ExamAttempt.CURRENT
                )

                if attempt_status not in [
                    ExamAttempt.CURRENT,
                    ExamAttempt.PASSED,
                    ExamAttempt.ARREAR,
                ]:

                    attempt_status = (
                        ExamAttempt.CURRENT
                    )

                exam_date = (
                    attempt_data.get(
                        "exam_date"
                    )
                    or attempt_data.get(
                        "examDate"
                    )
                )

                ExamAttempt.objects.update_or_create(
                    subject=subject,
                    attempt_number=attempt_number,
                    defaults={
                        "attempt_status":
                            attempt_status,

                        "exam_date":
                            exam_date or None,
                    }
                )

    # =====================================================
    # DELETE REMOVED SUBJECTS
    # =====================================================

    Subject.objects.filter(
        semester_record=record
    ).exclude(
        id__in=existing_subject_ids
    ).delete()

    return Response(
        {
            "success": True,
            "message": (
                f"Semester {semester_number} "
                "saved successfully."
            ),
            "semester":
                semester_number,
        },
        status=status.HTTP_200_OK
    )


# =========================================================
# COMPLETE SEMESTER
#
# IMPORTANT:
#
# This does NOT start 15 days.
#
# It only marks the semester as completely filled.
# =========================================================

@api_view(["POST"])
def complete_semester(
    request,
    user_id,
    semester_number
):

    try:

        profile, semester, record = (
            get_semester_record(
                user_id,
                semester_number
            )
        )

    except (
        StudentProfile.DoesNotExist,
        Semester.DoesNotExist,
        SemesterRecord.DoesNotExist
    ):

        return Response(
            {
                "success": False,
                "message": (
                    "Semester record not found."
                )
            },
            status=status.HTTP_404_NOT_FOUND
        )

    # -----------------------------------------------------
    # COURSE ALREADY LOCKED
    # -----------------------------------------------------

    if refresh_course_lock(profile):

        return Response(
            {
                "success": False,
                "message": (
                    "The Memory Book is locked."
                )
            },
            status=status.HTTP_403_FORBIDDEN
        )

    # -----------------------------------------------------
    # CHECK ALL MARKS
    # -----------------------------------------------------

    if not semester_marks_are_complete(
        record
    ):

        return Response(
            {
                "success": False,
                "message": (
                    "Please fill every subject's "
                    "internal and external marks "
                    "before completing this semester."
                )
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    # -----------------------------------------------------
    # COMPLETE ONLY THIS SEMESTER
    # -----------------------------------------------------

    now = timezone.now()

    record.completed_at = now

    # VERY IMPORTANT:
    # No semester deadline.
    record.edit_deadline = None

    # Individual semester is never locked.
    record.locked = False

    record.save(
        update_fields=[
            "completed_at",
            "edit_deadline",
            "locked"
        ]
    )

    return Response(
        {
            "success": True,
            "message": (
                f"Semester {semester_number} "
                "completed successfully."
            ),

            "completed_at":
                timezone.localtime(
                    record.completed_at
                ),

            "edit_deadline":
                None,

            "course_completed":
                profile.course_completed_at
                is not None,

            "course_edit_deadline":
                profile.course_edit_deadline,

            "course_locked":
                profile.course_locked,
        },
        status=status.HTTP_200_OK
    )


# =========================================================
# FULL COURSE STATUS
# =========================================================

@api_view(["GET"])
def full_course_status(
    request,
    user_id
):

    try:

        profile = StudentProfile.objects.get(
            user_id=user_id
        )

        course = Course.objects.get(
            course_name=profile.course_name
        )

    except StudentProfile.DoesNotExist:

        return Response(
            {
                "success": False,
                "message": (
                    "Student profile not found."
                )
            },
            status=status.HTTP_404_NOT_FOUND
        )

    except Course.DoesNotExist:

        return Response(
            {
                "success": False,
                "message": (
                    "Course not found."
                )
            },
            status=status.HTTP_404_NOT_FOUND
        )

    # -----------------------------------------------------
    # CHECK COURSE LOCK
    # -----------------------------------------------------

    course_locked = refresh_course_lock(
        profile
    )

    # -----------------------------------------------------
    # COUNT COMPLETED SEMESTERS
    # -----------------------------------------------------

    total_semesters = (
        course.total_semesters
    )

    completed_semesters = (
        SemesterRecord.objects
        .filter(
            student=profile,
            completed_at__isnull=False
        )
        .count()
    )

    full_course_complete = (
        completed_semesters
        >= total_semesters
    )

    remaining_seconds = None

    if profile.course_edit_deadline:

        now = timezone.now()

        if profile.course_edit_deadline > now:

            remaining_seconds = int(
                (
                    profile.course_edit_deadline
                    - now
                ).total_seconds()
            )

        else:

            remaining_seconds = 0

    return Response(
        {
            "success": True,

            "total_semesters":
                total_semesters,

            "completed_semesters":
                completed_semesters,

            "full_course_complete":
                full_course_complete,

            "course_completed_at":
                profile.course_completed_at,

            "course_edit_deadline":
                profile.course_edit_deadline,

            "course_locked":
                course_locked,

            "remaining_seconds":
                remaining_seconds,
        },
        status=status.HTTP_200_OK
    )


# =========================================================
# COMPLETE FULL COURSE
#
# THIS is the ONLY place where the 15-day period starts.
# =========================================================

@api_view(["POST"])
def complete_full_course(
    request,
    user_id
):

    try:

        profile = StudentProfile.objects.get(
            user_id=user_id
        )

        course = Course.objects.get(
            course_name=profile.course_name
        )

    except StudentProfile.DoesNotExist:

        return Response(
            {
                "success": False,
                "message": (
                    "Student profile not found."
                )
            },
            status=status.HTTP_404_NOT_FOUND
        )

    except Course.DoesNotExist:

        return Response(
            {
                "success": False,
                "message": (
                    "Course not found."
                )
            },
            status=status.HTTP_404_NOT_FOUND
        )

    # -----------------------------------------------------
    # ALREADY LOCKED
    # -----------------------------------------------------

    if refresh_course_lock(profile):

        return Response(
            {
                "success": False,
                "message": (
                    "Your Memory Book is already locked."
                )
            },
            status=status.HTTP_403_FORBIDDEN
        )

    # -----------------------------------------------------
    # ALREADY COMPLETED
    # -----------------------------------------------------

    if profile.course_completed_at:

        return Response(
            {
                "success": True,
                "message": (
                    "The 15-day editing period "
                    "has already started."
                ),

                "course_completed_at":
                    profile.course_completed_at,

                "course_edit_deadline":
                    profile.course_edit_deadline,

                "course_locked":
                    profile.course_locked,
            },
            status=status.HTTP_200_OK
        )

    # =====================================================
    # VERIFY EVERY SEMESTER
    # =====================================================

    semesters = (
        Semester.objects
        .filter(
            course=course
        )
        .order_by(
            "semester_number"
        )
    )

    if semesters.count() != course.total_semesters:

        return Response(
            {
                "success": False,
                "message": (
                    "Course semester configuration "
                    "is incomplete."
                )
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    incomplete_semesters = []

    for semester in semesters:

        try:

            record = SemesterRecord.objects.get(
                student=profile,
                semester=semester
            )

        except SemesterRecord.DoesNotExist:

            incomplete_semesters.append(
                semester.semester_number
            )

            continue

        # Semester must have been completed
        if record.completed_at is None:

            incomplete_semesters.append(
                semester.semester_number
            )

            continue

        # Double-check actual marks
        if not semester_marks_are_complete(
            record
        ):

            incomplete_semesters.append(
                semester.semester_number
            )

    # -----------------------------------------------------
    # SOME SEMESTERS ARE NOT COMPLETE
    # -----------------------------------------------------

    if incomplete_semesters:

        semester_list = ", ".join(
            str(number)
            for number in incomplete_semesters
        )

        return Response(
            {
                "success": False,
                "message": (
                    "Please completely fill all "
                    "semesters before starting "
                    "the 15-day editing period."
                ),
                "incomplete_semesters":
                    incomplete_semesters,
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    # =====================================================
    # START ONE COURSE-WIDE 15-DAY PERIOD
    # =====================================================

    now = timezone.now()

    deadline = (
        now
        + timezone.timedelta(
            days=15
        )
    )

    profile.course_completed_at = now

    profile.course_edit_deadline = (
        deadline
    )

    profile.course_locked = False

    profile.save(
        update_fields=[
            "course_completed_at",
            "course_edit_deadline",
            "course_locked"
        ]
    )

    return Response(
        {
            "success": True,

            "message": (
                "All semesters are complete. "
                "The 15-day course-wide "
                "editing period has started."
            ),

            "course_completed_at":
                timezone.localtime(
                    profile.course_completed_at
                ),

            "course_edit_deadline":
                timezone.localtime(
                    profile.course_edit_deadline
                ),

            "remaining_seconds":
                15 * 24 * 60 * 60,

            "course_locked":
                False,
        },
        status=status.HTTP_200_OK
    )