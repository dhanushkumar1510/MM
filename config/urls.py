from django.contrib import admin
from django.urls import path

from marks.views import (
    api_test,
    register,
    login_user,
    student_profile,
    semester_status,
    get_semester,
    save_semester,
    complete_semester,
    full_course_status,
    complete_full_course,
)


urlpatterns = [

    # =====================================================
    # ADMIN
    # =====================================================

    path(
        "admin/",
        admin.site.urls
    ),

    # =====================================================
    # API TEST
    # =====================================================

    path(
        "api/test/",
        api_test
    ),

    # =====================================================
    # REGISTER
    # =====================================================

    path(
        "api/register/",
        register
    ),

    # =====================================================
    # LOGIN
    # =====================================================

    path(
        "api/login/",
        login_user
    ),

    # =====================================================
    # STUDENT PROFILE
    # =====================================================

    path(
        "api/student/<int:user_id>/",
        student_profile
    ),

    # =====================================================
    # SEMESTER STATUS
    # =====================================================

    path(
        "api/student/<int:user_id>/semester/<int:semester_number>/status/",
        semester_status
    ),

    # =====================================================
    # GET SEMESTER DATA
    # =====================================================

    path(
        "api/student/<int:user_id>/semester/<int:semester_number>/",
        get_semester
    ),

    # =====================================================
    # SAVE SEMESTER
    # =====================================================

    path(
        "api/student/<int:user_id>/semester/<int:semester_number>/save/",
        save_semester
    ),

    # =====================================================
    # COMPLETE SEMESTER
    #
    # This ONLY completes the semester.
    # It does NOT start 15 days.
    # =====================================================

    path(
        "api/student/<int:user_id>/semester/<int:semester_number>/complete/",
        complete_semester
    ),

    # =====================================================
    # FULL COURSE STATUS
    # =====================================================

    path(
        "api/student/<int:user_id>/course/status/",
        full_course_status
    ),

    # =====================================================
    # COMPLETE FULL COURSE
    #
    # This is the ONLY endpoint that starts
    # the 15-day editing period.
    # =====================================================

    path(
        "api/student/<int:user_id>/course/complete/",
        complete_full_course
    ),
]