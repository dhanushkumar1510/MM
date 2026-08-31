from django.contrib import admin

from .models import (
    Course,
    Semester,
    SemesterRecord,
    InternalDefinition,
    StudentProfile,
    Subject,
    InternalExam,
    ExternalExam,
    ExamAttempt,
)


admin.site.register(Course)
admin.site.register(Semester)
admin.site.register(SemesterRecord)
admin.site.register(InternalDefinition)
admin.site.register(StudentProfile)
admin.site.register(Subject)
admin.site.register(InternalExam)
admin.site.register(ExternalExam)
admin.site.register(ExamAttempt)