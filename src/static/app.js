document.addEventListener("DOMContentLoaded", () => {
  const AUTH_TOKEN_KEY = "teacherAuthToken";
  const AUTH_USER_KEY = "teacherAuthUser";

  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const signupSubmitBtn = document.getElementById("signup-submit");
  const messageDiv = document.getElementById("message");

  const userMenuBtn = document.getElementById("user-menu-btn");
  const userMenu = document.getElementById("user-menu");
  const openLoginBtn = document.getElementById("open-login-btn");
  const loginModal = document.getElementById("login-modal");
  const closeLoginBtn = document.getElementById("close-login-btn");
  const loginForm = document.getElementById("login-form");

  function getAuthToken() {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  }

  function isTeacherLoggedIn() {
    return !!getAuthToken();
  }

  function showMessage(text, type) {
    messageDiv.textContent = text;
    messageDiv.className = type;
    messageDiv.classList.remove("hidden");

    setTimeout(() => {
      messageDiv.classList.add("hidden");
    }, 5000);
  }

  function setLoggedOutState() {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
    updateAuthUI();
    fetchActivities();
  }

  function updateAuthUI() {
    if (isTeacherLoggedIn()) {
      const username = localStorage.getItem(AUTH_USER_KEY) || "Teacher";
      openLoginBtn.textContent = `Logout (${username})`;
      signupSubmitBtn.disabled = false;
      signupSubmitBtn.title = "";
    } else {
      openLoginBtn.textContent = "Login";
      signupSubmitBtn.disabled = true;
      signupSubmitBtn.title = "Teacher login required";
    }
  }

  function getAuthHeaders() {
    const token = getAuthToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  function getParticipantsHTML(activityName, participants) {
    if (participants.length === 0) {
      return `<p><em>No participants yet</em></p>`;
    }

    return `<div class="participants-section">
      <h5>Participants:</h5>
      <ul class="participants-list">
        ${participants
          .map((email) => {
            const deleteControl = isTeacherLoggedIn()
              ? `<button class="delete-btn" data-activity="${activityName}" data-email="${email}" title="Unregister">❌</button>`
              : "";
            return `<li><span class="participant-email">${email}</span>${deleteControl}</li>`;
          })
          .join("")}
      </ul>
    </div>`;
  }

  async function fetchActivities() {
    try {
      const response = await fetch("/activities");
      const activities = await response.json();

      activitiesList.innerHTML = "";
      activitySelect.innerHTML = '<option value="">-- Select an activity --</option>';

      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";

        const spotsLeft = details.max_participants - details.participants.length;

        activityCard.innerHTML = `
          <h4>${name}</h4>
          <p>${details.description}</p>
          <p><strong>Schedule:</strong> ${details.schedule}</p>
          <p><strong>Availability:</strong> ${spotsLeft} spots left</p>
          <div class="participants-container">
            ${getParticipantsHTML(name, details.participants)}
          </div>
        `;

        activitiesList.appendChild(activityCard);

        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        activitySelect.appendChild(option);
      });

      document.querySelectorAll(".delete-btn").forEach((button) => {
        button.addEventListener("click", handleUnregister);
      });
    } catch (error) {
      activitiesList.innerHTML =
        "<p>Failed to load activities. Please try again later.</p>";
      console.error("Error fetching activities:", error);
    }
  }

  async function handleUnregister(event) {
    const button = event.target;
    const activity = button.getAttribute("data-activity");
    const email = button.getAttribute("data-email");

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(
          activity
        )}/unregister?email=${encodeURIComponent(email)}`,
        {
          method: "DELETE",
          headers: {
            ...getAuthHeaders(),
          },
        }
      );

      const result = await response.json();

      if (response.ok) {
        showMessage(result.message, "success");
        fetchActivities();
      } else if (response.status === 401) {
        showMessage(result.detail || "Teacher login required", "error");
        setLoggedOutState();
      } else {
        showMessage(result.detail || "An error occurred", "error");
      }
    } catch (error) {
      showMessage("Failed to unregister. Please try again.", "error");
      console.error("Error unregistering:", error);
    }
  }

  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!isTeacherLoggedIn()) {
      showMessage("Only logged-in teachers can register students.", "error");
      return;
    }

    const email = document.getElementById("email").value;
    const activity = document.getElementById("activity").value;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(
          activity
        )}/signup?email=${encodeURIComponent(email)}`,
        {
          method: "POST",
          headers: {
            ...getAuthHeaders(),
          },
        }
      );

      const result = await response.json();

      if (response.ok) {
        showMessage(result.message, "success");
        signupForm.reset();
        fetchActivities();
      } else if (response.status === 401) {
        showMessage(result.detail || "Teacher login required", "error");
        setLoggedOutState();
      } else {
        showMessage(result.detail || "An error occurred", "error");
      }
    } catch (error) {
      showMessage("Failed to sign up. Please try again.", "error");
      console.error("Error signing up:", error);
    }
  });

  userMenuBtn.addEventListener("click", () => {
    userMenu.classList.toggle("hidden");
  });

  openLoginBtn.addEventListener("click", () => {
    userMenu.classList.add("hidden");

    if (isTeacherLoggedIn()) {
      setLoggedOutState();
      showMessage("Logged out.", "info");
      return;
    }

    loginModal.classList.remove("hidden");
  });

  closeLoginBtn.addEventListener("click", () => {
    loginModal.classList.add("hidden");
  });

  loginModal.addEventListener("click", (event) => {
    if (event.target === loginModal) {
      loginModal.classList.add("hidden");
    }
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;

    try {
      const response = await fetch("/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username, password }),
      });

      const result = await response.json();

      if (response.ok) {
        localStorage.setItem(AUTH_TOKEN_KEY, result.token);
        localStorage.setItem(AUTH_USER_KEY, result.username);
        loginForm.reset();
        loginModal.classList.add("hidden");
        updateAuthUI();
        fetchActivities();
        showMessage(`Logged in as ${result.username}.`, "success");
      } else {
        showMessage(result.detail || "Login failed", "error");
      }
    } catch (error) {
      showMessage("Login failed. Please try again.", "error");
      console.error("Error during login:", error);
    }
  });

  document.addEventListener("click", (event) => {
    if (!userMenu.contains(event.target) && event.target !== userMenuBtn) {
      userMenu.classList.add("hidden");
    }
  });

  updateAuthUI();
  fetchActivities();
});
