import { useEffect, useMemo, useState } from "react";
import "./App.css";

const API_BASE_URL = import.meta.env.VITE_API_URL;

/* =========================================================
   COURSE LIST
========================================================= */

const COURSE_LIST = [
  { name: "B.E / B.Tech", category: "Engineering", semesters: 8 },
  { name: "M.E / M.Tech", category: "Engineering", semesters: 4 },

  { name: "B.A", category: "Arts & Science", semesters: 6 },
  { name: "B.Sc", category: "Arts & Science", semesters: 6 },
  { name: "B.Com", category: "Arts & Science", semesters: 6 },
  { name: "BCA", category: "Arts & Science", semesters: 6 },
  { name: "M.A", category: "Arts & Science", semesters: 4 },
  { name: "M.Sc", category: "Arts & Science", semesters: 4 },
  { name: "M.Com", category: "Arts & Science", semesters: 4 },

  { name: "MCA", category: "Computer & Management", semesters: 4 },
  { name: "MBA", category: "Computer & Management", semesters: 4 },

  { name: "D.Pharm", category: "Pharmacy", semesters: 4 },
  { name: "B.Pharm", category: "Pharmacy", semesters: 8 },
  { name: "Pharm.D", category: "Pharmacy", semesters: 12 },

  {
    name: "B.Sc Radiology",
    category: "Allied Health Sciences",
    semesters: 6,
  },
  {
    name: "B.Sc Medical Laboratory Technology",
    category: "Allied Health Sciences",
    semesters: 6,
  },
  {
    name: "B.Sc Cardiac Technology",
    category: "Allied Health Sciences",
    semesters: 6,
  },
  {
    name: "B.Sc Operation Theatre Technology",
    category: "Allied Health Sciences",
    semesters: 6,
  },
  {
    name: "B.Sc Dialysis Technology",
    category: "Allied Health Sciences",
    semesters: 6,
  },
  {
    name: "B.Sc Respiratory Therapy",
    category: "Allied Health Sciences",
    semesters: 6,
  },
  {
    name: "B.Sc Anaesthesia Technology",
    category: "Allied Health Sciences",
    semesters: 6,
  },
  {
    name: "B.Sc Optometry",
    category: "Allied Health Sciences",
    semesters: 6,
  },
  {
    name: "B.Sc Nutrition & Dietetics",
    category: "Allied Health Sciences",
    semesters: 6,
  },
  {
    name: "B.Sc Psychology",
    category: "Allied Health Sciences",
    semesters: 6,
  },
];

const SPECIAL_MARKS = ["-", "N/A", "NIL"];

/* =========================================================
   YEAR LIST
========================================================= */

const CURRENT_YEAR = new Date().getFullYear();

const YEAR_LIST = Array.from(
  { length: CURRENT_YEAR - 1960 + 1 },
  (_, index) => CURRENT_YEAR - index
).filter((year) => /^\d{4}$/.test(String(year)));

/* =========================================================
   HELPERS
========================================================= */

function createSubject(id, name = "") {
  return {
    id,
    name,
    internals: [],
    external: {
      maximum: 100,
      mark: "",
    },
  };
}

function createSemester(number) {
  return {
    number,
    subjects: [createSubject(`${number}-1`)],
    internalCount: 0,
    internalMaximums: [],
    completed: false,
  };
}

function createAcademicData(totalSemesters) {
  const data = {};

  for (let i = 1; i <= totalSemesters; i++) {
    data[i] = createSemester(i);
  }

  return data;
}

function isSpecialMark(value) {
  return SPECIAL_MARKS.includes(
    String(value || "")
      .trim()
      .toUpperCase()
  );
}

function isValidMark(value, maximum) {
  const mark = String(value || "").trim();

  if (!mark) return false;

  if (isSpecialMark(mark)) return true;

  const number = Number(mark);

  if (!Number.isFinite(number)) {
    return false;
  }

  return number >= 0 && number <= Number(maximum);
}

function isSemesterComplete(semester) {
  if (!semester) return false;

  if (!semester.subjects?.length) {
    return false;
  }

  if (
    semester.internalMaximums.length !==
    semester.internalCount
  ) {
    return false;
  }

  for (const maximum of semester.internalMaximums) {
    if (!maximum || Number(maximum) <= 0) {
      return false;
    }
  }

  for (const subject of semester.subjects) {
    if (!subject.name.trim()) {
      return false;
    }

    if (
      !isValidMark(
        subject.external.mark,
        subject.external.maximum
      )
    ) {
      return false;
    }

    if (
      subject.internals.length !==
      semester.internalCount
    ) {
      return false;
    }

    for (
      let i = 0;
      i < semester.internalCount;
      i++
    ) {
      if (
        !isValidMark(
          subject.internals[i]?.mark,
          semester.internalMaximums[i]
        )
      ) {
        return false;
      }
    }
  }

  return true;
}

function isFullCourseComplete(data, totalSemesters) {
  for (let i = 1; i <= totalSemesters; i++) {
    if (!isSemesterComplete(data[i])) {
      return false;
    }
  }

  return true;
}

function formatDate(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/* =========================================================
   PASSED OUT CHECK
========================================================= */

function isPassedOut(admissionYear, totalSemesters) {
  const durationYears = Math.ceil(
    Number(totalSemesters) / 2
  );

  const finalAcademicYear =
    Number(admissionYear) +
    durationYears -
    1;

  return CURRENT_YEAR > finalAcademicYear;
}

/* =========================================================
   LOCAL STORAGE
   IMPORTANT:
   Password is NEVER stored here.
========================================================= */

function getUsers() {
  try {
    return JSON.parse(
      localStorage.getItem("mm_users") || "[]"
    );
  } catch {
    return [];
  }
}

function saveUsers(users) {
  localStorage.setItem(
    "mm_users",
    JSON.stringify(users)
  );
}

/* =========================================================
   APP
========================================================= */

function App() {
  const [page, setPage] = useState("home");
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    const savedUser =
      localStorage.getItem("mm_current_user");

    if (savedUser) {
      try {
        setCurrentUser(JSON.parse(savedUser));
        setPage("home");
      } catch {
        localStorage.removeItem(
          "mm_current_user"
        );
      }
    }
  }, []);

  if (
    page === "dashboard" &&
    currentUser
  ) {
    return (
      <Dashboard
        user={currentUser}
        onLogout={() => {
          localStorage.removeItem(
            "mm_current_user"
          );

          setCurrentUser(null);
          setPage("home");
        }}
        onUpdate={(updatedUser) => {
          // Keep only the logged-in user/profile in memory.
          // Academic marks are stored in Django/MySQL.
          setCurrentUser(updatedUser);

          localStorage.setItem(
            "mm_current_user",
            JSON.stringify({
              id: updatedUser.id,
              username: updatedUser.username,
              email: updatedUser.email,
              fullName: updatedUser.fullName,
              phone: updatedUser.phone,
              courseName: updatedUser.courseName,
              courseCategory: updatedUser.courseCategory,
              admissionYear: updatedUser.admissionYear,
              totalSemesters: updatedUser.totalSemesters,
            })
          );
        }}
      />
    );
  }

  return (
    <AuthFlow
      page={page}
      setPage={setPage}
      currentUser={currentUser}
      onLogin={(user) => {
        localStorage.setItem(
          "mm_current_user",
          JSON.stringify(user)
        );

        setCurrentUser(user);
        setPage("dashboard");
      }}
    />
  );
}

/* =========================================================
   AUTH FLOW
========================================================= */

function AuthFlow({
  page,
  setPage,
  currentUser,
  onLogin,
}) {
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [loginData, setLoginData] =
    useState({
      email: "",
      password: "",
    });

  const [registerData, setRegisterData] =
    useState({
      fullName: "",
      email: "",
      phone: "",
      password: "",
      courseName: "B.E / B.Tech",
      admissionYear: "",
    });

  const [forgotEmail, setForgotEmail] =
    useState("");

  const course = useMemo(() => {
    return (
      COURSE_LIST.find(
        (item) =>
          item.name ===
          registerData.courseName
      ) || COURSE_LIST[0]
    );
  }, [registerData.courseName]);

  const clearMessages = () => {
    setError("");
    setSuccess("");
  };

  /* =======================================================
     HOME
  ======================================================= */

  if (page === "home") {
    return (
      <div className="landing-page">

        <div className="landing-decoration decoration-one" />
        <div className="landing-decoration decoration-two" />

        {/* TOP LEFT BRAND */}

        <div className="site-logo">
          <div className="site-logo-cap">
            🎓
          </div>

          <div className="site-logo-text">
            <strong>MM</strong>
            <span>Memorable Marks</span>
          </div>
        </div>

        <div className="landing-content">

          <p className="landing-small">
            YOUR ACADEMIC MEMORY BOOK
          </p>

          <h1>
            Memorable Marks
          </h1>

          <p className="landing-description">
            Preserve your academic journey,
            semester by semester.
          </p>

          {/* PORTRAIT MEMORY BOOK */}

          <button
            type="button"
            className="memory-book"
            onClick={() => {
              clearMessages();

              if (currentUser) {
                setPage("dashboard");
              } else {
                setPage("auth-choice");
              }
            }}
            aria-label="Open Memorable Marks"
          >

            <div className="book-cover">

              <div className="book-cover-inner">

                <div className="book-cap">
                  🎓
                </div>

                <span className="book-label">
                  ACADEMIC
                </span>

                <h2>
                  Memorable
                  <br />
                  Marks
                </h2>

                <p className="book-subtitle">
                  Your academic memories,
                  preserved for you.
                </p>

                <div className="book-divider" />

                <div className="book-open-area">

                  <span>
                    {currentUser
                      ? "WELCOME BACK"
                      : "WELCOME TO"}
                  </span>

                  <strong>
                    Academic
                    <br />
                    Memory Book
                  </strong>

                  <small>
                    {currentUser
                      ? "Touch to open your saved marks."
                      : "Touch to create or login to your account."}
                  </small>

                </div>

                <div className="book-arrow">
                  →
                </div>

                <div className="book-page-number">
                  MM · 01
                </div>

              </div>

            </div>

          </button>

          {/* DISCLAIMER */}

          <div className="memory-disclaimer">

            <strong>
              Personal Memory Book
            </strong>

            <p>
              Only memories, not official marks,
              are stored here.
            </p>

            <span>
              The marks entered in Memorable Marks
              are for personal memory purposes only
              and should not be considered official
              academic records.
            </span>

          </div>

          <p className="landing-footer">
            Your marks. Your memories. Your journey.
          </p>

        </div>

      </div>
    );
  }

  /* =======================================================
     AUTH CHOICE
  ======================================================= */

  if (page === "auth-choice") {
    return (
      <div className="landing-page">

        <div className="auth-choice-card">

          <div className="choice-logo">
            🎓
          </div>

          <p className="landing-small">
            MEMORABLE MARKS
          </p>

          <h1>
            Open Your Memory Book
          </h1>

          <p>
            Do you already have an account?
          </p>

          <div className="choice-buttons">

            <button
              className="choice-button main-choice"
              onClick={() => {
                clearMessages();
                setPage("login");
              }}
            >
              Login
            </button>

            <button
              className="choice-button"
              onClick={() => {
                clearMessages();
                setPage("register");
              }}
            >
              Create Account
            </button>

          </div>

          <button
            className="back-link"
            onClick={() => {
              clearMessages();
              setPage("home");
            }}
          >
            ← Back
          </button>

        </div>

      </div>
    );
  }

  /* =======================================================
     LOGIN
  ======================================================= */

  if (page === "login") {

    const handleLogin = async (event) => {
      event.preventDefault();

      clearMessages();

      const email =
        loginData.email
          .trim()
          .toLowerCase();

      const password =
        loginData.password;

      if (!email || !password) {
        setError(
          "Please enter your email and password."
        );

        return;
      }

      try {

        const response = await fetch(
          `${API_BASE_URL}/login/`,
          {
            method: "POST",

            headers: {
              "Content-Type": "application/json",
            },

            body: JSON.stringify({
              username: email,
              password: password,
            }),
          }
        );

        const data =
          await response.json();

        if (!response.ok) {
          setError(
            data.message ||
            "Invalid email/username or password."
          );

          return;
        }

        /*
          Django returns the complete student profile.
          Do NOT read academic/profile data from localStorage.
          Academic records are loaded from Django/MySQL.
        */

        const selectedCourse =
          COURSE_LIST.find(
            (item) =>
              item.name === data.user.course_name
          ) ||
          COURSE_LIST[0];

        const loggedInUser = {
          id: data.user.id,
          username: data.user.username,
          email: data.user.email,

          fullName:
            data.user.full_name ||
            data.user.username,

          phone:
            data.user.phone || "",

          courseName:
            data.user.course_name ||
            selectedCourse.name,

          courseCategory:
            data.user.course_category ||
            selectedCourse.category,

          admissionYear:
            data.user.admission_year || "",

          totalSemesters:
            selectedCourse.semesters,

          academicData:
            createAcademicData(
              selectedCourse.semesters
            ),

        };

        if (
          loggedInUser.admissionYear &&
          isPassedOut(
            loggedInUser.admissionYear,
            loggedInUser.totalSemesters
          )
        ) {
          setError(
            "Passed-out students cannot use the Memory Book."
          );

          return;
        }

        onLogin(
          loggedInUser
        );

      } catch (error) {

        console.error(
          "Login error:",
          error
        );

        setError(
          "Unable to connect to Django. Make sure the Django server is running."
        );
      }
    };

    return (
      <AuthPage>

        <button
          className="auth-back"
          onClick={() => {
            clearMessages();
            setPage("auth-choice");
          }}
        >
          ← Back
        </button>

        <div className="auth-logo">
          🎓
        </div>

        <span className="auth-label">
          WELCOME BACK
        </span>

        <h1>Login</h1>

        <p className="auth-description">
          Continue preserving your
          academic memories.
        </p>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        {success && (
          <div className="success-message">
            {success}
          </div>
        )}

        <form
          className="auth-form"
          onSubmit={handleLogin}
        >

          <label>Email Address</label>

          <input
            type="email"
            value={loginData.email}
            onChange={(event) =>
              setLoginData({
                ...loginData,
                email:
                  event.target.value,
              })
            }
            placeholder="Enter your email"
          />

          <label>Password</label>

          <input
            type="password"
            value={loginData.password}
            onChange={(event) =>
              setLoginData({
                ...loginData,
                password:
                  event.target.value,
              })
            }
            placeholder="Enter your password"
          />

          <button
            type="button"
            className="forgot-button"
            onClick={() => {
              clearMessages();
              setPage("forgot");
            }}
          >
            Forgot Password?
          </button>

          <button
            type="submit"
            className="auth-primary"
          >
            Login
          </button>

        </form>

        <div className="auth-divider">
          Don't have an account?
        </div>

        <button
          className="auth-secondary"
          onClick={() => {
            clearMessages();
            setPage("register");
          }}
        >
          Create Account
        </button>

        <div className="another-email-note">

          <strong>
            Using another email?
          </strong>

          <span>
            You can create a separate login
            using another email ID even if
            your other basic details are the same.
          </span>

        </div>

      </AuthPage>
    );
  }

  /* =======================================================
     REGISTER
  ======================================================= */

  if (page === "register") {

    const handleRegister = async (event) => {
      event.preventDefault();

      clearMessages();

      const fullName =
        registerData.fullName.trim();

      const email =
        registerData.email
          .trim()
          .toLowerCase();

      const phone =
        registerData.phone.trim();

      const password =
        registerData.password;

      const admissionYear =
        Number(
          registerData.admissionYear
        );

      if (
        !fullName ||
        !email ||
        !phone ||
        !password ||
        !registerData.admissionYear
      ) {
        setError(
          "Please fill all required fields."
        );

        return;
      }

      if (!email.includes("@")) {
        setError(
          "Please enter a valid email address."
        );

        return;
      }

      if (!/^\d{10}$/.test(phone)) {
        setError(
          "Phone number must contain exactly 10 digits."
        );

        return;
      }

      /*
        Django requires a minimum of 8 characters.
      */

      if (password.length < 8) {
        setError(
          "Password must contain at least 8 characters."
        );

        return;
      }

      if (
        !/^\d{4}$/.test(
          String(
            registerData.admissionYear
          )
        )
      ) {
        setError(
          "Please select a valid 4-digit admission year."
        );

        return;
      }

      if (
        admissionYear < 1960 ||
        admissionYear > CURRENT_YEAR
      ) {
        setError(
          "Please select a valid admission year."
        );

        return;
      }

      if (
        isPassedOut(
          admissionYear,
          course.semesters
        )
      ) {
        setError(
          "Passed-out students cannot create a Memory Book account."
        );

        return;
      }

      try {

        /*
          Send authentication information
          to Django.

          Password is sent directly to Django
          and is NOT saved in localStorage.
        */

        const response =
          await fetch(
            `${API_BASE_URL}/register/`,
            {
              method: "POST",

              headers: {
                "Content-Type": "application/json",
              },

              body: JSON.stringify({
                 username: fullName,
    email: email,
    password: password,
    full_name: fullName,
    phone: phone,
    course_name: course.name,
    course_category: course.category,
    admission_year: admissionYear,
              }),
            }
          );

        const rawText =
          await response.text();

        let data = {};

        if (rawText) {
          try {
            data = JSON.parse(rawText);
          } catch (parseError) {
            console.error(
              "Register: response was not valid JSON.",
              "Status:", response.status,
              "Body:", rawText
            );

            setError(
              response.ok
                ? "Account may have been created, but the server sent an unexpected response. Please try logging in."
                : `Registration failed (status ${response.status}).`
            );

            return;
          }
        }

        if (!response.ok) {

          console.error(
            "Register failed.",
            "Status:", response.status,
            "Body:", data
          );

          let firstError = null;

          if (data.errors) {
            firstError =
              Object.values(data.errors)
                .flat()
                .find(Boolean);
          } else if (data.message) {
            firstError = data.message;
          } else if (data.detail) {
            firstError = data.detail;
          } else if (
            typeof data === "object" &&
            data !== null
          ) {
            // DRF default validation error shape:
            // { "email": ["already exists"], "username": [...] }
            const flattened = Object.entries(data)
              .map(([field, value]) => {
                const message = Array.isArray(value)
                  ? value.join(" ")
                  : String(value);
                return `${field}: ${message}`;
              });

            firstError = flattened.length
              ? flattened.join(" | ")
              : null;
          }

          setError(
            firstError ||
            `Registration failed (status ${response.status}).`
          );

          return;
        }

        /*
          Registration is now completely handled by Django.
          The profile is stored in StudentProfile/MySQL.
          Password is never stored in localStorage.
        */

        setLoginData({
          email,
          password: "",
        });

        setSuccess(
          "Account created successfully. You can now login."
        );

        setPage(
          "login"
        );

      } catch (error) {

        console.error(
          "Registration error:",
          error
        );

        setError(
          "Unable to connect to Django. Make sure the Django server is running."
        );
      }
    };

    return (
      <AuthPage wide>

        <button
          className="auth-back"
          onClick={() => {
            clearMessages();
            setPage("auth-choice");
          }}
        >
          ← Back
        </button>

        <div className="auth-logo">
          🎓
        </div>

        <span className="auth-label">
          START YOUR MEMORY BOOK
        </span>

        <h1>
          Create Account
        </h1>

        <p className="auth-description">
          Start preserving your academic
          memories.
        </p>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        {success && (
          <div className="success-message">
            {success}
          </div>
        )}

        <form
          className="auth-form"
          onSubmit={handleRegister}
        >

          <div className="register-grid">

            <div>

              <label>
                Full Name
              </label>

              <input
                value={
                  registerData.fullName
                }
                onChange={(event) =>
                  setRegisterData({
                    ...registerData,
                    fullName:
                      event.target.value,
                  })
                }
                placeholder="Enter full name"
              />

            </div>

            <div>

              <label>
                Email Address
              </label>

              <input
                type="email"
                value={
                  registerData.email
                }
                onChange={(event) =>
                  setRegisterData({
                    ...registerData,
                    email:
                      event.target.value,
                  })
                }
                placeholder="Enter email"
              />

            </div>

            <div>

              <label>
                Phone Number
              </label>

              <input
                type="tel"
                value={
                  registerData.phone
                }
                onChange={(event) =>
                  setRegisterData({
                    ...registerData,
                    phone:
                      event.target.value
                        .replace(/\D/g, "")
                        .slice(0, 10),
                  })
                }
                maxLength="10"
                placeholder="10 digit phone number"
              />

            </div>

            <div>

              <label>
                Password
              </label>

              <input
                type="password"
                value={
                  registerData.password
                }
                onChange={(event) =>
                  setRegisterData({
                    ...registerData,
                    password:
                      event.target.value,
                  })
                }
                placeholder="Minimum 8 characters"
              />

            </div>

            <div>

              <label>
                Course
              </label>

              <select
                value={
                  registerData.courseName
                }
                onChange={(event) =>
                  setRegisterData({
                    ...registerData,
                    courseName:
                      event.target.value,
                  })
                }
              >

                {COURSE_LIST.map(
                  (item) => (
                    <option
                      key={item.name}
                      value={item.name}
                    >
                      {item.name}
                    </option>
                  )
                )}

              </select>

            </div>

            <div>

              <label>
                Admission Year
              </label>

              <select
                value={
                  registerData.admissionYear
                }
                onChange={(event) =>
                  setRegisterData({
                    ...registerData,
                    admissionYear:
                      event.target.value,
                  })
                }
              >

                <option value="">
                  Select year
                </option>

                {YEAR_LIST.map(
                  (year) => (
                    <option
                      key={year}
                      value={year}
                    >
                      {year}
                    </option>
                  )
                )}

              </select>

            </div>

          </div>

          <div className="course-preview">

            <div>

              <span>
                Category
              </span>

              <strong>
                {course.category}
              </strong>

            </div>

            <div>

              <span>
                Total Semesters
              </span>

              <strong>
                {course.semesters}
              </strong>

            </div>

          </div>

          <button
            type="submit"
            className="auth-primary"
          >
            Create Account
          </button>

        </form>

        <div className="auth-divider">
          Already have an account?
        </div>

        <button
          className="auth-secondary"
          onClick={() => {
            clearMessages();
            setPage("login");
          }}
        >
          Login
        </button>

      </AuthPage>
    );
  }

  /* =======================================================
     FORGOT PASSWORD
  ======================================================= */

  if (page === "forgot") {

    const handleForgot = (event) => {
      event.preventDefault();

      clearMessages();

      const email =
        forgotEmail
          .trim()
          .toLowerCase();

      if (!email) {
        setError(
          "Please enter your email address."
        );

        return;
      }

      const users =
        getUsers();

      const exists =
        users.some(
          (user) =>
            user.email?.toLowerCase() ===
            email
        );

      if (!exists) {
        setError(
          "No account exists with this email."
        );

        return;
      }

      setSuccess(
        "Account found. If you want another login, use another email to create a separate account."
      );
    };

    return (
      <AuthPage>

        <button
          className="auth-back"
          onClick={() => {
            clearMessages();
            setPage("login");
          }}
        >
          ← Back to Login
        </button>

        <div className="auth-logo">
          🔑
        </div>

        <span className="auth-label">
          ACCOUNT RECOVERY
        </span>

        <h1>
          Forgot Password?
        </h1>

        <p className="auth-description">
          Enter the email connected to
          your account.
        </p>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        {success && (
          <div className="success-message">
            {success}
          </div>
        )}

        <form
          className="auth-form"
          onSubmit={handleForgot}
        >

          <label>
            Email Address
          </label>

          <input
            type="email"
            value={forgotEmail}
            onChange={(event) => {
              setForgotEmail(
                event.target.value
              );

              clearMessages();
            }}
            placeholder="Enter account email"
          />

          <button
            type="submit"
            className="auth-primary"
          >
            Check Account
          </button>

        </form>

        <button
          className="auth-secondary forgot-create"
          onClick={() => {
            clearMessages();
            setPage("register");
          }}
        >
          Use Another Email
        </button>

      </AuthPage>
    );
  }

  return null;
}

/* =========================================================
   AUTH PAGE
========================================================= */

function AuthPage({
  children,
  wide = false,
}) {
  return (
    <div className="auth-page">

      <div
        className={`auth-card ${
          wide
            ? "auth-card-wide"
            : ""
        }`}
      >
        {children}
      </div>

    </div>
  );
}

/* =========================================================
   DASHBOARD
========================================================= */

function Dashboard({
  user,
  onLogout,
  onUpdate,
}) {

  const course =
    COURSE_LIST.find(
      (item) =>
        item.name ===
        user.courseName
    ) || {
      name: user.courseName,
      category:
        user.courseCategory,
      semesters:
        user.totalSemesters,
    };

  const [academicData, setAcademicData] =
    useState(
      createAcademicData(
        course.semesters
      )
    );

  const [courseCompletedAt, setCourseCompletedAt] =
    useState(null);

  const [courseEditDeadline, setCourseEditDeadline] =
    useState(null);

  const [courseLocked, setCourseLocked] =
    useState(false);

  const [loadingAcademicData, setLoadingAcademicData] =
    useState(true);

  const [selectedSemester, setSelectedSemester] =
    useState(1);

  const [semesterMode, setSemesterMode] =
    useState("view");

  const [message, setMessage] =
    useState("");

  const [error, setError] =
    useState("");

  const [showInternalSetup, setShowInternalSetup] =
    useState(false);

  const [internalCount, setInternalCount] =
    useState(3);

  const [internalMaximums, setInternalMaximums] =
    useState([50, 50, 100]);

  const [showAddSubject, setShowAddSubject] =
    useState(false);

  const [newSubjectName, setNewSubjectName] =
    useState("");

  const currentSemester =
    academicData[selectedSemester];

  const fullCourseComplete =
    isFullCourseComplete(
      academicData,
      course.semesters
    );

  const completedSemesterCount =
    Array.from(
      {
        length:
          course.semesters,
      },
      (_, index) => index + 1
    ).filter((number) =>
      isSemesterComplete(
        academicData[number]
      )
    ).length;

  const percentage = Math.round(
    (completedSemesterCount /
      course.semesters) *
      100
  );

  const editingExpired =
    Boolean(
      courseEditDeadline &&
      new Date() >= new Date(courseEditDeadline)
    );

  const canEdit =
    !courseLocked &&
    !editingExpired;

  useEffect(() => {
    let cancelled = false;

    const loadAcademicData = async () => {
      setLoadingAcademicData(true);
      setError("");

      const loaded = createAcademicData(
        course.semesters
      );

      let loadedCourseCompletedAt = null;
      let loadedCourseEditDeadline = null;
      let loadedCourseLocked = false;

      try {
        for (
          let number = 1;
          number <= course.semesters;
          number++
        ) {
          const response = await fetch(
            `${API_BASE_URL}/student/${user.id}/semester/${number}/`
          );

          if (response.status === 404) {
            // A semester that has not been saved yet is simply blank.
            continue;
          }

          const data = await response.json();

          if (!response.ok || !data.success) {
            throw new Error(
              data.message ||
              `Unable to load Semester ${number}.`
            );
          }

          const subjects =
            Array.isArray(data.subjects)
              ? data.subjects.map(
                  (subject, index) => ({
                    id:
                      subject.id ??
                      `${number}-${index + 1}`,

                    name:
                      subject.subject_name ||
                      subject.subjectName ||
                      "",

                    internals:
                      Array.isArray(
                        subject.internals
                      )
                        ? subject.internals.map(
                            (item, internalIndex) => ({
                              number:
                                item.number ??
                                internalIndex + 1,
                              mark:
                                item.mark ?? "",
                            })
                          )
                        : [],

                    external: {
                      maximum:
                        Number(
                          subject.external?.maximum
                        ) || 100,

                      mark:
                        subject.external?.mark ??
                        "",
                    },
                  })
                )
              : [];

          loaded[number] = {
            number,
            subjects:
              subjects.length
                ? subjects
                : [
                    createSubject(
                      `${number}-1`
                    ),
                  ],

            internalCount:
              Number(
                data.internal_count
              ) || 0,

            internalMaximums:
              Array.isArray(
                data.internal_maximums
              )
                ? data.internal_maximums.map(Number)
                : [],

            completed:
              Boolean(data.completed),
          };

          // Semester completion is independent from the
          // course-wide 15-day editing period.
          // Do NOT use semester completed_at as the course timer.

        }

        // Load the ONE course-wide completion/timer record.
        const courseStatusResponse = await fetch(
          `${API_BASE_URL}/student/${user.id}/course/status/`
        );

        if (courseStatusResponse.ok) {
          const courseStatus =
            await courseStatusResponse.json();

          if (courseStatus.success) {
            loadedCourseCompletedAt =
              courseStatus.course_completed_at || null;

            loadedCourseEditDeadline =
              courseStatus.course_edit_deadline || null;

            loadedCourseLocked =
              Boolean(courseStatus.course_locked);
          }
        }

        if (!cancelled) {
          setAcademicData(loaded);
          setCourseCompletedAt(
            loadedCourseCompletedAt
          );
          setCourseEditDeadline(
            loadedCourseEditDeadline
          );
          setCourseLocked(
            loadedCourseLocked
          );
        }
      } catch (error) {
        console.error(
          "Academic data load error:",
          error
        );

        if (!cancelled) {
          setError(
            error.message ||
            "Unable to load your academic records from Django."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingAcademicData(false);
        }
      }
    };

    loadAcademicData();

    return () => {
      cancelled = true;
    };
  }, [user.id, course.semesters]);

  // Keep the course lock state accurate while the page is open.
  useEffect(() => {
    if (!courseEditDeadline) return undefined;

    const timer = setInterval(() => {
      if (new Date() >= new Date(courseEditDeadline)) {
        setCourseLocked(true);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [courseEditDeadline]);

  // Keep the course lock state accurate while the page is open.
  useEffect(() => {
    if (!courseEditDeadline) return undefined;

    const timer = setInterval(() => {
      if (new Date() >= new Date(courseEditDeadline)) {
        setCourseLocked(true);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [courseEditDeadline]);

  const clearMessages = () => {
    setMessage("");
    setError("");
  };

  const updateSemester = (
    semesterNumber,
    callback
  ) => {

    setAcademicData(
      (previous) => ({
        ...previous,

        [semesterNumber]:
          callback(
            previous[
              semesterNumber
            ]
          ),
      })
    );
  };

  /* =======================================================
     VIEW SEMESTER
  ======================================================= */

  const handleViewSemester = (
    semesterNumber
  ) => {

    clearMessages();

    setSelectedSemester(
      semesterNumber
    );

    setSemesterMode("view");

    setShowInternalSetup(false);
    setShowAddSubject(false);
  };

  /* =======================================================
     EDIT SEMESTER
  ======================================================= */

  const handleEditSemester = (
    semesterNumber
  ) => {

    clearMessages();

    if (!canEdit) {

      setError(
        "The 15-day editing period has ended. Your Memory Book is locked."
      );

      return;
    }

    setSelectedSemester(
      semesterNumber
    );

    setSemesterMode("edit");

    setShowInternalSetup(false);
    setShowAddSubject(false);
  };

  /* =======================================================
     INTERNAL SETUP
  ======================================================= */

  const openInternalSetup = () => {

    clearMessages();

    if (!canEdit) {

      setError(
        "Editing is currently locked."
      );

      return;
    }

    setInternalCount(
      currentSemester.internalCount
    );

    setInternalMaximums(
      currentSemester
        .internalMaximums.length
        ? [
            ...currentSemester
              .internalMaximums,
          ]
        : [50, 50, 100]
    );

    setShowInternalSetup(true);
  };

  const changeInternalCount = (
    value
  ) => {

    const count = Math.max(
      0,
      Math.min(
        10,
        Number(value)
      )
    );

    setInternalCount(count);

    setInternalMaximums(
      (previous) => {

        const updated = [
          ...previous,
        ];

        while (
          updated.length <
          count
        ) {
          updated.push(50);
        }

        return updated.slice(
          0,
          count
        );
      }
    );
  };

  const changeInternalMaximum = (
    index,
    value
  ) => {

    setInternalMaximums(
      (previous) => {

        const updated = [
          ...previous,
        ];

        updated[index] =
          value;

        return updated;
      }
    );
  };

  const applyInternalSetup = () => {

    clearMessages();

    if (!canEdit) {

      setError(
        "Editing is currently locked."
      );

      return;
    }

    for (
      let i = 0;
      i < internalCount;
      i++
    ) {

      if (
        !internalMaximums[i] ||
        Number(
          internalMaximums[i]
        ) <= 0
      ) {

        setError(
          `Enter a valid maximum mark for Internal ${
            i + 1
          }.`
        );

        return;
      }
    }

    updateSemester(
      selectedSemester,
      (semester) => {

        const subjects =
          semester.subjects.map(
            (subject) => ({
              ...subject,

              internals:
                Array.from(
                  {
                    length:
                      internalCount,
                  },
                  (_, index) => ({
                    number:
                      index + 1,

                    mark:
                      subject
                        .internals[
                        index
                      ]?.mark ||
                      "",
                  })
                ),
            })
          );

        return {
          ...semester,

          internalCount,

          internalMaximums:
            internalMaximums.map(
              Number
            ),

          subjects,

          completed: false,
        };
      }
    );

    setShowInternalSetup(
      false
    );

    setMessage(
      `Internal structure updated for Semester ${selectedSemester}.`
    );
  };

  /* =======================================================
     ADD SUBJECT
  ======================================================= */

  const addSubject = () => {

    clearMessages();

    if (!canEdit) {

      setError(
        "Editing is currently locked."
      );

      return;
    }

    const name =
      newSubjectName.trim();

    if (!name) {

      setError(
        "Please enter a subject name."
      );

      return;
    }

    updateSemester(
      selectedSemester,
      (semester) => ({
        ...semester,

        subjects: [
          ...semester.subjects,

          {
            ...createSubject(
              `${selectedSemester}-${Date.now()}`
            ),

            name,

            internals:
              Array.from(
                {
                  length:
                    semester.internalCount,
                },
                (_, index) => ({
                  number:
                    index + 1,
                  mark: "",
                })
              ),
          },
        ],

        completed: false,
      })
    );

    setNewSubjectName("");
    setShowAddSubject(false);
  };

  /* =======================================================
     DELETE SUBJECT
  ======================================================= */

  const deleteSubject = (
    subjectId
  ) => {

    clearMessages();

    if (!canEdit) {

      setError(
        "Editing is currently locked."
      );

      return;
    }

    updateSemester(
      selectedSemester,
      (semester) => ({
        ...semester,

        subjects:
          semester.subjects.filter(
            (subject) =>
              subject.id !==
              subjectId
          ),

        completed: false,
      })
    );
  };

  /* =======================================================
     SUBJECT NAME
  ======================================================= */

  const updateSubjectName = (
    subjectId,
    value
  ) => {

    if (!canEdit) return;

    updateSemester(
      selectedSemester,
      (semester) => ({
        ...semester,

        subjects:
          semester.subjects.map(
            (subject) =>
              subject.id ===
              subjectId
                ? {
                    ...subject,
                    name: value,
                  }
                : subject
          ),

        completed: false,
      })
    );
  };

  /* =======================================================
     INTERNAL MARK
  ======================================================= */

  const updateInternalMark = (
    subjectId,
    internalIndex,
    value
  ) => {

    clearMessages();

    if (!canEdit) {

      setError(
        "Editing is currently locked."
      );

      return;
    }

    const maximum =
      currentSemester
        .internalMaximums[
        internalIndex
      ];

    const trimmed =
      value.trim();

    if (
      trimmed &&
      !isSpecialMark(trimmed)
    ) {

      const number =
        Number(trimmed);

      if (
        !Number.isFinite(
          number
        )
      ) {

        setError(
          "Enter a valid mark or use -, N/A or Nil."
        );

        return;
      }

      if (
        number < 0 ||
        number >
          Number(maximum)
      ) {

        setError(
          `Internal ${
            internalIndex + 1
          } cannot be greater than ${maximum}.`
        );

        return;
      }
    }

    updateSemester(
      selectedSemester,
      (semester) => ({
        ...semester,

        subjects:
          semester.subjects.map(
            (subject) => {

              if (
                subject.id !==
                subjectId
              ) {
                return subject;
              }

              const internals = [
                ...subject.internals,
              ];

              internals[
                internalIndex
              ] = {
                ...internals[
                  internalIndex
                ],

                mark: value,
              };

              return {
                ...subject,
                internals,
              };
            }
          ),

        completed: false,
      })
    );
  };

  /* =======================================================
     EXTERNAL MAXIMUM
  ======================================================= */

  const updateExternalMaximum = (
    subjectId,
    value
  ) => {

    if (!canEdit) return;

    const maximum =
      Number(value);

    if (
      !maximum ||
      maximum <= 0
    ) {
      return;
    }

    updateSemester(
      selectedSemester,
      (semester) => ({
        ...semester,

        subjects:
          semester.subjects.map(
            (subject) =>
              subject.id ===
              subjectId
                ? {
                    ...subject,

                    external: {
                      ...subject.external,
                      maximum,
                    },
                  }
                : subject
          ),

        completed: false,
      })
    );
  };

  /* =======================================================
     EXTERNAL MARK
  ======================================================= */

  const updateExternalMark = (
    subjectId,
    value
  ) => {

    clearMessages();

    if (!canEdit) {

      setError(
        "Editing is currently locked."
      );

      return;
    }

    const subject =
      currentSemester.subjects.find(
        (item) =>
          item.id ===
          subjectId
      );

    const maximum =
      subject?.external?.maximum ||
      100;

    const trimmed =
      value.trim();

    if (
      trimmed &&
      !isSpecialMark(trimmed)
    ) {

      const number =
        Number(trimmed);

      if (
        !Number.isFinite(
          number
        )
      ) {

        setError(
          "Please enter a valid external mark."
        );

        return;
      }

      if (
        number < 0 ||
        number > maximum
      ) {

        setError(
          `External mark cannot be greater than ${maximum}.`
        );

        return;
      }
    }

    updateSemester(
      selectedSemester,
      (semester) => ({
        ...semester,

        subjects:
          semester.subjects.map(
            (item) =>
              item.id ===
              subjectId
                ? {
                    ...item,

                    external: {
                      ...item.external,
                      mark: value,
                    },
                  }
                : item
          ),

        completed: false,
      })
    );
  };

  /* =======================================================
     COMPLETE SEMESTER
  ======================================================= */

  const completeSemester = async () => {

    clearMessages();

    if (!canEdit) {
      setError(
        "Editing is currently locked."
      );
      return;
    }

    if (
      !isSemesterComplete(
        currentSemester
      )
    ) {
      setError(
        "Please fill every subject, internal mark and external mark before completing this semester."
      );
      return;
    }

    try {
      // Save the latest marks first.
      const saveResponse = await fetch(
        `${API_BASE_URL}/student/${user.id}/semester/${selectedSemester}/save/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            internalMaximums:
              currentSemester.internalMaximums,

            subjects:
              currentSemester.subjects.map(
                (subject) => ({
                  id:
                    Number.isFinite(
                      Number(subject.id)
                    )
                      ? Number(subject.id)
                      : undefined,

                  subject_name:
                    subject.name,

                  internals:
                    subject.internals,

                  external:
                    subject.external,

                  attempts:
                    subject.attempts || [],
                })
              ),
          }),
        }
      );

      const saveData =
        await saveResponse.json();

      if (!saveResponse.ok || !saveData.success) {
        throw new Error(
          saveData.message ||
          "Unable to save the semester."
        );
      }

      const response = await fetch(
        `${API_BASE_URL}/student/${user.id}/semester/${selectedSemester}/complete/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      const data =
        await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
          "Unable to complete the semester."
        );
      }

      updateSemester(
        selectedSemester,
        (semester) => ({
          ...semester,
          completed: true,
        })
      );

      setSemesterMode("view");

      setMessage(
        `Semester ${selectedSemester} completed successfully.`
      );
    } catch (error) {
      console.error(
        "Complete semester error:",
        error
      );

      setError(
        error.message ||
        "Unable to complete the semester."
      );
    }
  };

  /* =======================================================
     COMPLETE FULL COURSE
  ======================================================= */

  const completeFullCourse = async () => {

    clearMessages();

    if (!canEdit) {
      setError(
        "The 15-day editing period has ended. Your Memory Book is locked."
      );
      return;
    }

    if (!fullCourseComplete) {
      setError(
        `Complete all ${course.semesters} semesters before starting the 15-day editing period.`
      );
      return;
    }

    if (courseCompletedAt) {
      setMessage(
        `Full course was already completed on ${formatDate(
          courseCompletedAt
        )}.`
      );
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE_URL}/student/${user.id}/course/complete/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
          "Unable to start the 15-day editing period."
        );
      }

      setCourseCompletedAt(
        data.course_completed_at || null
      );

      setCourseEditDeadline(
        data.course_edit_deadline || null
      );

      setCourseLocked(
        Boolean(data.course_locked)
      );

      setSemesterMode("view");

      setMessage(
        "All semesters are complete. The 15-day editing period has started."
      );

    } catch (error) {

      console.error(
        "Complete full course error:",
        error
      );

      setError(
        error.message ||
        "Unable to start the 15-day editing period."
      );
    }
  };

  /* =======================================================
     DASHBOARD UI
  ======================================================= */

  if (loadingAcademicData) {
    return (
      <div className="dashboard-page">
        <main className="dashboard-content">
          <section className="progress-card">
            <strong>Loading your academic records...</strong>
            <p>
              Please wait while your marks are loaded from Django/MySQL.
            </p>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="dashboard-page">

      <header className="dashboard-header">

        <div className="dashboard-brand">

          <div className="brand-logo">
            🎓
          </div>

          <div>

            <h2>
              Memorable Marks
            </h2>

            <span>
              Academic Memory Book
            </span>

          </div>

        </div>

        <div className="dashboard-right">

          <span className="user-name">
            {user.fullName}
          </span>

          <button
            className="logout-button"
            onClick={onLogout}
          >
            Logout
          </button>

        </div>

      </header>

      <main className="dashboard-content">

        {/* HERO */}

        <section className="dashboard-hero">

          <div>

            <span className="auth-label">
              ACADEMIC MEMORY BOOK
            </span>

            <h1>
              {user.fullName}'s
              <br />
              Academic Journey
            </h1>

            <div className="hero-tags">

              <span>
                {course.name}
              </span>

              <span>
                {course.category}
              </span>

              <span>
                Admission Year:{" "}
                {user.admissionYear}
              </span>

            </div>

          </div>

          <div className="hero-logo-card">

            <div>
              🎓
            </div>

            <span>
              MY MEMORY BOOK
            </span>

          </div>

        </section>

        {/* PROGRESS */}

        <section className="progress-card">

          <div className="progress-heading">

            <div>

              <span>
                COURSE PROGRESS
              </span>

              <strong>
                {completedSemesterCount} /{" "}
                {course.semesters} Semesters
              </strong>

            </div>

            <b>
              {percentage}%
            </b>

          </div>

          <div className="progress-bar">

            <div
              style={{
                width:
                  `${percentage}%`,
              }}
            />

          </div>

        </section>

        {/* 15 DAY RULE */}

        <section className="rule-card">

          <div className="rule-number">
            15
          </div>

          <div>

            <h3>
              15-Day Editing Rule
            </h3>

            <p>
              The 15-day editing period
              does <strong>NOT</strong> start
              when one semester is completed.
            </p>

            <p>
              It starts only after all{" "}
              <strong>
                {course.semesters}
                {" "}
                semesters
              </strong>{" "}
              are completely filled.
            </p>

            <p>
              Use <strong>-</strong>,{" "}
              <strong>N/A</strong> or{" "}
              <strong>Nil</strong> when a
              mark is unavailable.
            </p>

            {courseCompletedAt && (
              <div className="deadline-box">

                <strong>
                  Full course completed:
                </strong>{" "}
                {formatDate(
                  courseCompletedAt
                )}

                <br />

                <strong>
                  Editing deadline:
                </strong>{" "}
                {formatDate(
                  courseEditDeadline
                )}

              </div>
            )}

          </div>

        </section>

        {message && (
          <div className="success-message">
            {message}
          </div>
        )}

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        {/* SEMESTERS */}

        <div className="semester-title">

          <div>

            <span className="auth-label">
              ACADEMIC RECORD
            </span>

            <h2>
              Semesters
            </h2>

          </div>

          <span>
            {course.semesters} Semesters
          </span>

        </div>

        <div className="semester-card-row">

          {Array.from(
            {
              length:
                course.semesters,
            },
            (_, index) => {

              const number =
                index + 1;

              const completed =
                isSemesterComplete(
                  academicData[
                    number
                  ]
                );

              const selected =
                number ===
                selectedSemester;

              return (
                <div
                  className={`semester-mini-card ${
                    selected
                      ? "selected"
                      : ""
                  } ${
                    completed
                      ? "semester-complete"
                      : ""
                  }`}
                  key={number}
                >

                  <div className="mini-sem-number">
                    {String(
                      number
                    ).padStart(
                      2,
                      "0"
                    )}
                  </div>

                  <div className="mini-sem-info">

                    <strong>
                      Semester{" "}
                      {number}
                    </strong>

                    <span>
                      {completed
                        ? "Completed"
                        : "Not Completed"}
                    </span>

                  </div>

                  <div className="semester-mini-actions">

                    <button
                      className={
                        selected &&
                        semesterMode ===
                          "view"
                          ? "active-view"
                          : ""
                      }
                      onClick={() =>
                        handleViewSemester(
                          number
                        )
                      }
                    >
                      View
                    </button>

                    <button
                      className={
                        selected &&
                        semesterMode ===
                          "edit"
                          ? "active-edit"
                          : ""
                      }
                      onClick={() =>
                        handleEditSemester(
                          number
                        )
                      }
                    >
                      Edit
                    </button>

                  </div>

                </div>
              );
            }
          )}

        </div>

        {/* SEMESTER DETAIL */}

        <section className="semester-detail-card">

          <div className="semester-detail-header">

            <div>

              <span className="auth-label">
                SEMESTER{" "}
                {selectedSemester}
              </span>

              <h2>
                Semester{" "}
                {selectedSemester}
              </h2>

              <p>
                {semesterMode ===
                "view"
                  ? "View your saved academic marks."
                  : "Edit your academic marks."}
              </p>

            </div>

            <div className="mode-display">

              <span>
                MODE
              </span>

              <strong>
                {semesterMode ===
                "view"
                  ? "VIEW"
                  : "EDIT"}
              </strong>

            </div>

          </div>

          {/* EDIT TOOLBAR */}

          {semesterMode ===
            "edit" && (
            <div className="edit-toolbar">

              <button
                className="secondary-button"
                onClick={
                  openInternalSetup
                }
                disabled={
                  !canEdit
                }
              >
                ⚙ Internal Setup
              </button>

              <button
                className="primary-small-button"
                onClick={() =>
                  setShowAddSubject(
                    !showAddSubject
                  )
                }
                disabled={
                  !canEdit
                }
              >
                + Add Subject
              </button>

            </div>
          )}

          {/* INTERNAL SETUP */}

          {semesterMode ===
            "edit" &&
            showInternalSetup && (

            <div className="internal-setup">

              <div className="setup-top">

                <div>

                  <h3>
                    Internal Exam
                    Structure
                  </h3>

                  <p>
                    Select the number of
                    internals and set the
                    maximum mark for each.
                    The same structure will
                    automatically apply to
                    every subject in this
                    semester.
                  </p>

                </div>

                <button
                  className="close-button"
                  onClick={() =>
                    setShowInternalSetup(
                      false
                    )
                  }
                >
                  ×
                </button>

              </div>

              <div className="setup-controls">

                <div>

                  <label>
                    Number of Internals
                  </label>

                  <select
                    value={
                      internalCount
                    }
                    onChange={(event) =>
                      changeInternalCount(
                        event.target.value
                      )
                    }
                  >

                    {Array.from(
                      {
                        length: 11,
                      },
                      (_, i) => i
                    ).map(
                      (number) => (
                        <option
                          key={number}
                          value={number}
                        >
                          {number}
                        </option>
                      )
                    )}

                  </select>

                </div>

                <div className="internal-options">

                  {Array.from(
                    {
                      length:
                        internalCount,
                    },
                    (_, index) => (

                      <div
                        key={index}
                      >

                        <label>
                          Internal{" "}
                          {index + 1}{" "}
                          Out Of
                        </label>

                        <input
                          type="number"
                          min="1"
                          value={
                            internalMaximums[
                              index
                            ] || ""
                          }
                          onChange={(
                            event
                          ) =>
                            changeInternalMaximum(
                              index,
                              event.target.value
                            )
                          }
                        />

                      </div>

                    )
                  )}

                </div>

              </div>

              <div className="setup-example">

                Example:

                <strong>
                  Internal 1 = 50
                </strong>
                {" , "}

                <strong>
                  Internal 2 = 50
                </strong>
                {" , "}

                <strong>
                  Internal 3 = 100
                </strong>

                <br />

                This same structure will
                automatically appear for
                every subject in this
                semester.

              </div>

              <button
                className="primary-small-button"
                onClick={
                  applyInternalSetup
                }
              >
                Apply Internal Structure
              </button>

            </div>
          )}

          {/* ADD SUBJECT */}

          {semesterMode ===
            "edit" &&
            showAddSubject && (

            <div className="add-subject-box">

              <input
                value={
                  newSubjectName
                }
                onChange={(event) =>
                  setNewSubjectName(
                    event.target.value
                  )
                }
                placeholder="Enter subject name"
                onKeyDown={(event) => {
                  if (
                    event.key ===
                    "Enter"
                  ) {
                    addSubject();
                  }
                }}
              />

              <button
                className="primary-small-button"
                onClick={
                  addSubject
                }
              >
                Add
              </button>

              <button
                className="secondary-button"
                onClick={() => {

                  setShowAddSubject(
                    false
                  );

                  setNewSubjectName(
                    ""
                  );

                }}
              >
                Cancel
              </button>

            </div>
          )}

          {/* MARKS TABLE */}

          <div className="marks-scroll">

            <table className="marks-table">

              <thead>

                <tr>

                  <th>
                    Subject
                  </th>

                  {currentSemester.internalMaximums.map(
                    (
                      maximum,
                      index
                    ) => (

                      <th
                        key={
                          index
                        }
                      >

                        Internal{" "}
                        {index + 1}

                        <small>
                          Out of{" "}
                          {maximum}
                        </small>

                      </th>

                    )
                  )}

                  <th>

                    External

                    <small>
                      Out of 100
                    </small>

                  </th>

                  {semesterMode ===
                    "edit" && (
                    <th>
                      Action
                    </th>
                  )}

                </tr>

              </thead>

              <tbody>

                {currentSemester.subjects.map(
                  (subject) => (

                    <tr
                      key={
                        subject.id
                      }
                    >

                      <td className="subject-name-cell">

                        {semesterMode ===
                        "view" ? (

                          <span>
                            {subject.name ||
                              "Unnamed Subject"}
                          </span>

                        ) : (

                          <input
                            value={
                              subject.name
                            }
                            onChange={(
                              event
                            ) =>
                              updateSubjectName(
                                subject.id,
                                event.target.value
                              )
                            }
                            placeholder="Enter subject name"
                          />

                        )}

                      </td>

                      {/* INTERNALS */}

                      {currentSemester.internalMaximums.map(
                        (
                          maximum,
                          index
                        ) => (

                          <td
                            key={
                              index
                            }
                            className="mark-cell"
                          >

                            {semesterMode ===
                            "view" ? (

                              <div className="view-mark">

                                <strong>
                                  {subject
                                    .internals[
                                    index
                                  ]?.mark ||
                                    "-"}
                                </strong>

                                <span>
                                  /{" "}
                                  {maximum}
                                </span>

                              </div>

                            ) : (

                              <div className="edit-mark">

                                <input
                                  value={
                                    subject
                                      .internals[
                                      index
                                    ]?.mark ||
                                    ""
                                  }
                                  onChange={(
                                    event
                                  ) =>
                                    updateInternalMark(
                                      subject.id,
                                      index,
                                      event.target.value
                                    )
                                  }
                                  placeholder="-"
                                />

                                <span>
                                  /{" "}
                                  {maximum}
                                </span>

                              </div>

                            )}

                          </td>

                        )
                      )}

                      {/* EXTERNAL */}

                      <td className="mark-cell">

                        {semesterMode ===
                        "view" ? (

                          <div className="view-mark">

                            <strong>
                              {subject
                                .external
                                .mark ||
                                "-"}
                            </strong>

                            <span>
                              /{" "}
                              {
                                subject
                                  .external
                                  .maximum
                              }
                            </span>

                          </div>

                        ) : (

                          <>

                            <div className="edit-mark">

                              <input
                                value={
                                  subject
                                    .external
                                    .mark
                                }
                                onChange={(
                                  event
                                ) =>
                                  updateExternalMark(
                                    subject.id,
                                    event.target.value
                                  )
                                }
                                placeholder="-"
                              />

                              <span>
                                /{" "}
                                {
                                  subject
                                    .external
                                    .maximum
                                }
                              </span>

                            </div>

                            <input
                              className="external-max"
                              type="number"
                              min="1"
                              value={
                                subject
                                  .external
                                  .maximum
                              }
                              onChange={(
                                event
                              ) =>
                                updateExternalMaximum(
                                  subject.id,
                                  event.target.value
                                )
                              }
                            />

                          </>

                        )}

                      </td>

                      {semesterMode ===
                        "edit" && (

                        <td>

                          <button
                            className="delete-button"
                            onClick={() =>
                              deleteSubject(
                                subject.id
                              )
                            }
                          >
                            Delete
                          </button>

                        </td>

                      )}

                    </tr>

                  )
                )}

              </tbody>

            </table>

          </div>

          <div className="marks-help">

            <span>
              ✓ Obtained marks cannot be
              greater than maximum marks.
            </span>

            <span>
              ✓ Use -, N/A or Nil if
              unavailable.
            </span>

          </div>

          <div className="semester-footer">

            <div>

              {isSemesterComplete(
                currentSemester
              ) ? (

                <span className="complete-badge">
                  ✓ Semester Completed
                </span>

              ) : (

                <span className="incomplete-badge">
                  Semester Not Completed
                </span>

              )}

            </div>

            {semesterMode ===
              "edit" && (

              <button
                className="primary-small-button"
                onClick={
                  completeSemester
                }
                disabled={
                  !canEdit
                }
              >
                Complete Semester
              </button>

            )}

          </div>

        </section>

        {/* FULL COURSE */}

        <section className="course-completion">

          <div>

            <span className="auth-label">
              FINAL COURSE CHECK
            </span>

            <h2>
              Complete Full Course
            </h2>

            <p>
              The 15-day editing period
              begins only after all{" "}
              {course.semesters}
              {" "}semesters
              are completely filled.
            </p>

          </div>

          <div className="course-completion-right">

            <div
              className={
                fullCourseComplete
                  ? "all-complete"
                  : "waiting-complete"
              }
            >

              {fullCourseComplete
                ? `✓ All ${course.semesters} Semesters Complete`
                : `${completedSemesterCount} / ${course.semesters} Complete`}

            </div>

            <button
              className="auth-primary"
              onClick={
                completeFullCourse
              }
              disabled={
                !fullCourseComplete ||
                Boolean(courseCompletedAt)
              }
            >

              {courseCompletedAt
                ? "15-Day Period Started"
                : "Start 15-Day Period"}

            </button>

          </div>

        </section>

        {/* LOCKED */}

        {editingExpired && (

          <section className="locked-card">

            <div className="locked-icon">
              🔒
            </div>

            <div>

              <h3>
                Memory Book Locked
              </h3>

              <p>
                The 15-day editing period
                ended on{" "}
                <strong>
                  {formatDate(
                    courseEditDeadline
                  )}
                </strong>
                . You can still view your
                academic memories, but
                editing is no longer
                available.
              </p>

            </div>

          </section>

        )}

      </main>

    </div>
  );
}

export default App;