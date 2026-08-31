from django.db import models
from django.contrib.auth.models import User
from django.core.validators import MinValueValidator, MaxValueValidator


# =========================================================
# STUDENT PROFILE
# =========================================================

class StudentProfile(models.Model):

    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name="profile"
    )

    full_name = models.CharField(
        max_length=100
    )

    phone = models.CharField(
        max_length=20
    )

    course_name = models.CharField(
        max_length=150
    )

    course_category = models.CharField(
        max_length=100
    )

    admission_year = models.PositiveIntegerField(
        validators=[
            MinValueValidator(1900),
            MaxValueValidator(9999)
        ]
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    # =====================================================
    # FULL COURSE COMPLETION
    #
    # The 15-day editing period belongs to the
    # COMPLETE COURSE, NOT to individual semesters.
    # =====================================================

    course_completed_at = models.DateTimeField(
        null=True,
        blank=True
    )

    course_edit_deadline = models.DateTimeField(
        null=True,
        blank=True
    )

    course_locked = models.BooleanField(
        default=False
    )

    def __str__(self):
        return self.full_name


# =========================================================
# COURSES
# =========================================================

class Course(models.Model):

    course_name = models.CharField(
        max_length=150,
        unique=True
    )

    category = models.CharField(
        max_length=100
    )

    total_semesters = models.PositiveIntegerField()

    def __str__(self):
        return self.course_name


# =========================================================
# SEMESTERS
# =========================================================

class Semester(models.Model):

    course = models.ForeignKey(
        Course,
        on_delete=models.CASCADE,
        related_name="semesters"
    )

    semester_number = models.PositiveIntegerField()

    class Meta:

        constraints = [
            models.UniqueConstraint(
                fields=[
                    "course",
                    "semester_number"
                ],
                name="unique_course_semester"
            )
        ]

        ordering = [
            "course",
            "semester_number"
        ]

    def __str__(self):

        return (
            f"{self.course.course_name} - "
            f"Semester {self.semester_number}"
        )


# =========================================================
# STUDENT SEMESTER RECORD
#
# IMPORTANT:
#
# There is NO 15-day deadline here.
#
# completed_at only means:
# "This semester has been completely filled."
#
# The actual 15-day deadline is stored in StudentProfile.
# =========================================================

class SemesterRecord(models.Model):

    student = models.ForeignKey(
        StudentProfile,
        on_delete=models.CASCADE,
        related_name="semester_records"
    )

    semester = models.ForeignKey(
        Semester,
        on_delete=models.CASCADE,
        related_name="student_records"
    )

    completed_at = models.DateTimeField(
        null=True,
        blank=True
    )

    # Kept for database compatibility.
    # It is NOT used for the 15-day course rule.
    edit_deadline = models.DateTimeField(
        null=True,
        blank=True
    )

    # Kept for database compatibility.
    # Individual semesters are never locked by the 15-day rule.
    locked = models.BooleanField(
        default=False
    )

    class Meta:

        constraints = [
            models.UniqueConstraint(
                fields=[
                    "student",
                    "semester"
                ],
                name="unique_student_semester_record"
            )
        ]

        ordering = [
            "semester__semester_number"
        ]

    def __str__(self):

        return (
            f"{self.student.full_name} - "
            f"Semester {self.semester.semester_number}"
        )


# =========================================================
# SUBJECTS
# =========================================================

class Subject(models.Model):

    semester_record = models.ForeignKey(
        SemesterRecord,
        on_delete=models.CASCADE,
        related_name="subjects"
    )

    subject_name = models.CharField(
        max_length=150
    )

    class Meta:

        ordering = [
            "id"
        ]

    def __str__(self):

        return (
            f"{self.subject_name} - "
            f"Sem "
            f"{self.semester_record.semester.semester_number}"
        )


# =========================================================
# INTERNAL EXAM CONFIGURATION
# =========================================================

class InternalDefinition(models.Model):

    semester_record = models.ForeignKey(
        SemesterRecord,
        on_delete=models.CASCADE,
        related_name="internal_definitions"
    )

    internal_number = models.PositiveIntegerField()

    maximum_mark = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        validators=[
            MinValueValidator(0.01)
        ]
    )

    class Meta:

        constraints = [
            models.UniqueConstraint(
                fields=[
                    "semester_record",
                    "internal_number"
                ],
                name="unique_semester_internal"
            )
        ]

        ordering = [
            "internal_number"
        ]

    def __str__(self):

        return (
            f"Sem "
            f"{self.semester_record.semester.semester_number} - "
            f"Internal "
            f"{self.internal_number}"
        )


# =========================================================
# INTERNAL EXAM MARKS
# =========================================================

class InternalExam(models.Model):

    subject = models.ForeignKey(
        Subject,
        on_delete=models.CASCADE,
        related_name="internal_exams"
    )

    internal = models.ForeignKey(
        InternalDefinition,
        on_delete=models.CASCADE,
        related_name="exam_marks"
    )

    obtained_mark = models.CharField(
        max_length=20,
        blank=True,
        null=True
    )

    class Meta:

        constraints = [
            models.UniqueConstraint(
                fields=[
                    "subject",
                    "internal"
                ],
                name="unique_subject_internal"
            )
        ]

        ordering = [
            "internal__internal_number"
        ]

    def __str__(self):

        return (
            f"{self.subject.subject_name} - "
            f"Internal "
            f"{self.internal.internal_number}"
        )


# =========================================================
# EXTERNAL EXAM
# =========================================================

class ExternalExam(models.Model):

    subject = models.OneToOneField(
        Subject,
        on_delete=models.CASCADE,
        related_name="external_exam"
    )

    maximum_mark = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        validators=[
            MinValueValidator(0.01)
        ]
    )

    obtained_mark = models.CharField(
        max_length=20,
        blank=True,
        null=True
    )

    def __str__(self):

        return (
            f"External - "
            f"{self.subject.subject_name}"
        )


# =========================================================
# EXAM ATTEMPTS / ARREARS
# =========================================================

class ExamAttempt(models.Model):

    CURRENT = "CURRENT"
    PASSED = "PASSED"
    ARREAR = "ARREAR"

    ATTEMPT_STATUS_CHOICES = [
        (
            CURRENT,
            "Current"
        ),
        (
            PASSED,
            "Passed"
        ),
        (
            ARREAR,
            "Arrear"
        ),
    ]

    subject = models.ForeignKey(
        Subject,
        on_delete=models.CASCADE,
        related_name="attempts"
    )

    attempt_number = models.PositiveIntegerField()

    attempt_status = models.CharField(
        max_length=10,
        choices=ATTEMPT_STATUS_CHOICES,
        default=CURRENT
    )

    exam_date = models.DateField(
        null=True,
        blank=True
    )

    class Meta:

        constraints = [
            models.UniqueConstraint(
                fields=[
                    "subject",
                    "attempt_number"
                ],
                name="unique_subject_attempt"
            )
        ]

        ordering = [
            "attempt_number"
        ]

    def __str__(self):

        return (
            f"{self.subject.subject_name} - "
            f"Attempt "
            f"{self.attempt_number}"
        )