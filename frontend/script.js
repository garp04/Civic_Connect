const API_HOST_1 = 'http://127.0.0.1:5000'; 
const API_HOST_2 = 'http://localhost:5000';  

function showSystemNotification(message, type = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.style.cssText = 'position: fixed; top: 20px; right: 20px; z-index: 99999; display: flex; flex-direction: column; gap: 10px; font-family: sans-serif;';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    const bgColor = type === 'success' ? '#4CAF50' : type === 'error' ? '#f44336' : '#2196F3';
    
    toast.style.cssText = `
        background-color: ${bgColor};
        color: white;
        padding: 12px 24px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        font-weight: 500;
        font-size: 14px;
        opacity: 0;
        transform: translateY(-20px);
        transition: all 0.3s ease;
    `;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '1';
        toast.style.transform = 'translateY(0)';
    }, 10);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-20px)';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

async function apiFetch(path, options = {}) {
    try {
        let response = await fetch(API_HOST_1 + path, options);
        if (!response.ok && response.status === 0) { 
            response = await fetch(API_HOST_2 + path, options);
        }
        return response;
    } catch (error) {
        try {
            return await fetch(API_HOST_2 + path, options);
        } catch (finalError) {
            throw finalError;
        }
    }
}

const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");

if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (loginMessage) loginMessage.textContent = "";

        const credentials = {
            username: document.getElementById("username").value,
            password: document.getElementById("password").value
        };

        try {
            const response = await apiFetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(credentials)
            });

            const result = await response.json();

            if (response.ok) {
                localStorage.setItem('authToken', result.token);
                localStorage.setItem('userRole', result.role);

                if (loginMessage) {
                    loginMessage.style.color = 'green';
                    loginMessage.textContent = 'Login successful! Redirecting...';
                }
                
                showSystemNotification('Login successful! Welcome back.');
                updateUI(); 

                setTimeout(() => {
                    if (result.role === 'admin') {
                        window.location.href = 'admin.html';
                    } else {
                        window.location.href = 'index.html';
                    }
                }, 1000);

            } else {
                if (loginMessage) {
                    loginMessage.style.color = 'red';
                    loginMessage.textContent = result.message || 'Login failed. Invalid credentials.';
                }
                showSystemNotification(result.message || 'Login failed. Please check credentials.', 'error');
            }

        } catch (error) {
            console.error('Login Network Error:', error);
            if (loginMessage) {
                loginMessage.style.color = 'red';
                loginMessage.textContent = 'Could not connect to the server. Please ensure the backend is running.';
            }
        }
    });
}

window.logout = function() {
    localStorage.removeItem('authToken');
    localStorage.removeItem('userRole');
    showSystemNotification('Logged out successfully.', 'info');
    setTimeout(() => {
        window.location.href = 'index.html';
    }, 1000);
};

function updateUI() {
    const token = localStorage.getItem('authToken');
    const role = localStorage.getItem('userRole');
    const nav = document.querySelector('header nav');
    
    const adminLink = document.getElementById('adminDashboardLink');
    const citizenLink = document.getElementById('citizenDashboardLink');
    const loginLink = document.querySelector('a[href="login.html"]');

    if (adminLink) {
        adminLink.style.display = (token && role === 'admin') ? 'block' : 'none';
    }

    if (citizenLink) {
        citizenLink.style.display = (token && role === 'citizen') ? 'block' : 'none';
    }
    
    if (nav) {
        const existingLogout = nav.querySelector('#logoutButton');
        if (existingLogout) {
            existingLogout.remove();
        }
        
        if (token) {
            if (loginLink) loginLink.style.display = 'none';
            
            const logoutButton = document.createElement('button');
            logoutButton.id = 'logoutButton';
            logoutButton.textContent = 'Logout';
            logoutButton.onclick = window.logout; 
            logoutButton.style.cssText = 'cursor: pointer; margin-left: 10px; background-color: #f44336; border: none; padding: 8px 15px; border-radius: 4px; color: white; width: auto; font-weight: bold;';

            nav.appendChild(logoutButton);
        } else {
            if (loginLink) loginLink.style.display = 'block';
        }
        
        const issueForm = document.getElementById("issueForm");
        const loginPrompt = document.getElementById("loginPrompt");
        
        if (issueForm && loginPrompt) { 
            if (token) {
                issueForm.style.display = 'block';
                loginPrompt.style.display = 'none';
                
                // Fetch logged-in user details to automatically populate reporting context
                apiFetch('/api/me', {
                    headers: { 'Authorization': `Bearer ${token}` }
                })
                .then(res => res.json())
                .then(user => {
                    if (user && user.name) {
                        let userInfoDiv = document.getElementById('loggedInUserInfo');
                        if (!userInfoDiv) {
                            userInfoDiv = document.createElement('div');
                            userInfoDiv.id = 'loggedInUserInfo';
                            userInfoDiv.style.cssText = `
                                background: #04132c;
                                border: 1.5px solid #3ea6ff;
                                border-radius: 8px;
                                padding: 12px 16px;
                                margin-bottom: 20px;
                                font-size: 0.9rem;
                                color: #e2e8f0;
                                display: flex;
                                align-items: center;
                                gap: 10px;
                                font-family: system-ui, -apple-system, sans-serif;
                                box-shadow: 0 0 10px rgba(62, 166, 255, 0.15);
                            `;
                            issueForm.insertBefore(userInfoDiv, issueForm.firstChild);
                        }
                        userInfoDiv.innerHTML = `
                            <span style="font-size: 1.2rem;">👤</span>
                            <div>
                                Reporting as: <strong style="color: #ffffff;">${user.name}</strong> 
                                <span style="color: #94a3b8; font-size: 0.85rem; margin-left: 4px;">(${user.email})</span>
                            </div>
                        `;
                        
                        // Autofill any existing reporter fields in the template if applicable
                        const formNameInput = document.getElementById('reporterName') || document.querySelector('[name="name"]') || document.querySelector('[name="reporterName"]');
                        const formEmailInput = document.getElementById('reporterEmail') || document.querySelector('[name="email"]') || document.querySelector('[name="reporterEmail"]');
                        if (formNameInput) formNameInput.value = user.name;
                        if (formEmailInput) formEmailInput.value = user.email;
                    }
                })
                .catch(err => console.warn("Failed to fetch user context for autofill: ", err));

            } else {
                issueForm.style.display = 'none';
                loginPrompt.style.display = 'block'; 
            }
        }
    }
}
updateUI();

const reportForm = document.getElementById("issueForm");
const confirmation = document.getElementById("confirmation");

if (reportForm) {
    if (confirmation) {
        confirmation.style.display = 'none';
        confirmation.innerHTML = ''; 
    }

    reportForm.addEventListener("submit", async (e) => {
        e.preventDefault(); 
        
        const submitButton = reportForm.querySelector('button[type="submit"]');
        if (submitButton) submitButton.disabled = true;

        const token = localStorage.getItem('authToken');
        const headers = {};
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        try {
            const response = await apiFetch('/api/issues', {
                method: 'POST',
                body: new FormData(reportForm),
                headers: headers 
            });

            if (!response.ok) {
                const errorPayload = await response.json().catch(() => ({ message: "Unknown server error processing submission." }));
                throw new Error(errorPayload.message || `Server responded with status: ${response.status}`);
            }

            const result = await response.json();
            const trackingId = result.trackingId || 'N/A';

            showSystemNotification(`Complaint Registered! Tracking ID ${trackingId} has been sent to your email.`);

            reportForm.reset();
            reportForm.style.display = 'none';

            if (confirmation) {
                confirmation.style.cssText = `
                    border: 1.5px solid #3ea6ff; 
                    padding: 24px; 
                    border-radius: 12px; 
                    background: #000000; 
                    box-shadow: 0 0 20px rgba(62, 166, 255, 0.35); 
                    font-family: system-ui, -apple-system, sans-serif; 
                    color: #ffffff;
                    display: block;
                `;
                confirmation.innerHTML = `
                    <h3 style="color: #2ecc71; margin: 0; font-size: 1.3rem; font-weight: 700; text-shadow: 0 0 10px rgba(46, 204, 113, 0.3);">Report Logged Successfully!</h3>
                    <p style="margin-top: 15px; color: #e2e8f0; line-height: 1.6;">Your unique complaint tracking details have been successfully dispatched directly to your registered email or phone number.</p>
                    <div style="margin: 20px 0; padding: 12px; background: #04132c; border: 1px dashed #3ea6ff; border-radius: 6px; text-align: center;">
                        <span style="font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.05em; color: #3ea6ff; display: block; margin-bottom: 4px;">Your Tracking ID</span>
                        <code style="font-family: monospace; font-size: 1.3rem; font-weight: bold; color: #ffffff; letter-spacing: 1px;">${trackingId}</code>
                    </div>
                    <p style="margin-bottom: 0; font-size: 0.95rem; color: #94a3b8;">You can check real-time updates on your issue anytime by logging into your <a href="dashboard.html" style="color: #3ea6ff; font-weight: bold; text-decoration: none; border-bottom: 1px solid #3ea6ff;">Citizen Dashboard</a>.</p>
                `;
            }

        } catch (error) {
            console.error('Detailed Form Submission Error:', error);
            showSystemNotification(`Error submitting issue: ${error.message}`, 'error');
        } finally {
            if (submitButton) submitButton.disabled = false;
        }
    });
}

const issuesList = document.getElementById("issuesList");

if (issuesList) {
    const loadIssues = async () => {
        try {
            const response = await apiFetch(`/api/issues?t=${Date.now()}`);
            if (response.ok) {
                const issues = await response.json(); 
                issuesList.innerHTML = ''; 
                if (issues.length === 0) {
                    issuesList.innerHTML = '<p>No issues have been reported yet.</p>';
                } else {
                    issues.forEach(issue => {
                        let li = document.createElement("li");
                        const statusColor = issue.status === 'Pending' ? 'orange' : issue.status === 'Resolved' ? 'green' : issue.status === 'Invalid' ? 'red' : 'blue';

                        li.innerHTML = `
                            <strong>${issue.name}</strong> reported: ${issue.description} <br>
                            Location: ${issue.location} &nbsp;|&nbsp; 
                            Status: <span style="font-weight: bold; color:${statusColor};">${issue.status}</span> <br>
                            Tracking ID: ${issue.trackingId}
                            <hr>
                        `;
                        issuesList.appendChild(li);
                    });
                }
            } else {
                issuesList.innerHTML = '<p>Error fetching issues from the server.</p>';
            }
        } catch (error) {
            console.error('Network Error:', error);
            issuesList.innerHTML = '<p>Could not connect to the backend server to load issues.</p>';
        }
    };
    loadIssues();
}

const issueManagementList = document.getElementById('issueManagementList');
const feedbackReviewList = document.getElementById('feedbackReviewList');
const issueManagementContainer = document.getElementById('issueManagementContainer');
const feedbackReviewContainer = document.getElementById('feedbackReviewContainer');

window.showAdminTab = function(tabName) {
    const issueBtn = document.getElementById('showIssuesBtn');
    const feedbackBtn = document.getElementById('showFeedbackBtn');
    if (!issueManagementContainer || !feedbackReviewContainer) return; 

    if (tabName === 'issues') {
        issueManagementContainer.style.display = 'block';
        feedbackReviewContainer.style.display = 'none';
        if (issueBtn) { issueBtn.style.backgroundColor = '#0077cc'; issueBtn.style.color = 'white'; }
        if (feedbackBtn) { feedbackBtn.style.backgroundColor = '#f0f0f0'; feedbackBtn.style.color = 'black'; }
    } else if (tabName === 'feedback') {
        issueManagementContainer.style.display = 'none';
        feedbackReviewContainer.style.display = 'block';
        if (issueBtn) { issueBtn.style.backgroundColor = '#f0f0f0'; issueBtn.style.color = 'black'; }
        if (feedbackBtn) { feedbackBtn.style.backgroundColor = '#0077cc'; feedbackBtn.style.color = 'white'; }
    }
};

if (issueManagementList) {
    const token = localStorage.getItem('authToken');
    const role = localStorage.getItem('userRole');

    if (!token || role !== 'admin') {
        issueManagementList.innerHTML = '<p style="color:red;">Unauthorized access. Please log in as an Admin.</p>';
        window.location.href = 'login.html'; 
    } else {
        loadIssuesForAdmin(token);
        window.showAdminTab('issues'); 
    }
}

async function loadIssuesForAdmin(token) {
    try {
        const response = await apiFetch(`/api/issues/admin?t=${Date.now()}`, { 
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`, 
                'Content-Type': 'application/json'
            }
        });
        if (response.ok) {
            const issues = await response.json();
            renderAdminIssueList(issues, token);
        } else {
            issueManagementList.innerHTML = '<p style="color:red;">Failed to load issues for administration. (Token Expired or Invalid)</p>';
        }
        loadFeedbackForAdmin(token); 
    } catch (error) {
        issueManagementList.innerHTML = '<p style="color:red;">Network Error: Cannot connect to API.</p>';
    }
}

async function loadFeedbackForAdmin(token) {
    if (!feedbackReviewList) return;
    try {
        const response = await apiFetch(`/api/issues/admin/feedback-review?t=${Date.now()}`, { 
            method: 'GET',
            headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
        });
        if (response.ok) {
            const issues = await response.json();
            renderFeedbackReviewList(issues); 
        } else {
            feedbackReviewList.innerHTML = '<p style="color:red;">Failed to load feedback queue.</p>';
        }
    } catch (error) {
        feedbackReviewList.innerHTML = '<p style="color:red;">Network Error: Cannot connect to API for feedback review.</p>';
    }
}

function renderAdminIssueList(issues, token) {
    if (issues.length === 0) {
        issueManagementList.innerHTML = '<p style="color: #94a3b8; text-align: center; padding: 20px;">No issues have been reported yet.</p>';
        return;
    }

    issueManagementList.innerHTML = issues.map(issue => {
        const statusColor = issue.status === 'Pending' ? '#ffa500' : issue.status === 'Resolved' ? '#2ecc71' : issue.status === 'Invalid' ? '#e74c3c' : '#3ea6ff';
        const badgeBg = issue.status === 'Pending' ? '#2c1a04' : issue.status === 'Resolved' ? '#061c0f' : issue.status === 'Invalid' ? '#1c0606' : '#04132c';
        
        const statuses = ['Pending', 'In Progress', 'Resolved', 'Invalid'];
        const selectOptions = statuses.map(s => 
            `<option value="${s}" ${issue.status === s ? 'selected' : ''} style="background: #111; color: #fff;">${s}</option>`
        ).join('');

        const safeIssueType = (issue.issueType || 'General_Admin').replace(/_/g, ' ');

        return `
            <div style="border: 1.5px solid #3ea6ff; padding: 24px; margin-bottom: 20px; border-radius: 12px; background: #000000; box-shadow: 0 0 15px rgba(62, 166, 255, 0.35), inset 0 0 5px rgba(62, 166, 255, 0.1); display: flex; flex-direction: column; gap: 15px; font-family: system-ui, -apple-system, sans-serif; color: #ffffff;">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 10px;">
                    <h4 style="margin: 0; color: #ffffff; font-size: 1.2rem; font-weight: 700; text-shadow: 0 0 10px rgba(62, 166, 255, 0.5);">
                        Review Issue (ID: <code style="font-family: monospace; color: #3ea6ff; font-weight: bold;">${issue.trackingId}</code>)
                    </h4>
                    <span style="font-size: 0.75rem; font-weight: 600; padding: 4px 10px; border-radius: 9999px; background: ${badgeBg}; color: ${statusColor}; border: 1px solid ${statusColor}; text-transform: uppercase; letter-spacing: 0.05em;">
                        ${issue.status}
                    </span>
                </div>

                <div style="display: grid; grid-template-columns: 1fr; gap: 20px; margin: 10px 0;">
                    <div style="display: flex; flex-direction: column; gap: 10px;">
                        <p style="margin: 0; font-size: 0.95rem; color: #e2e8f0; line-height: 1.5;">
                            <strong style="color: #3ea6ff; font-size: 0.8rem; display: block; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 2px;">Issue Category</strong>
                            ${safeIssueType}
                        </p>
                        <p style="margin: 0; font-size: 0.95rem; color: #e2e8f0; line-height: 1.5;">
                            <strong style="color: #3ea6ff; font-size: 0.8rem; display: block; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 2px;">Description</strong>
                            ${issue.description || '—'}
                        </p>
                        <p style="margin: 0; font-size: 0.95rem; color: #e2e8f0; line-height: 1.5;">
                            <strong style="color: #3ea6ff; font-size: 0.8rem; display: block; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 2px;">Location</strong>
                            ${issue.location || '—'}
                        </p>
                        <p style="margin: 0; font-size: 0.95rem; color: #94a3b8; line-height: 1.5;">
                            <strong style="color: #3ea6ff; font-size: 0.8rem; display: block; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 2px;">Reported By</strong>
                            ${issue.name || 'Anonymous User'}
                        </p>
                    </div>

                    <div>
                        <strong style="color: #3ea6ff; font-size: 0.8rem; display: block; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 6px;">Evidence Image</strong>
                        ${issue.image ? `
                            <div style="border-radius: 8px; overflow: hidden; border: 1px solid rgba(62, 166, 255, 0.3); max-height: 250px; background: #050505; display: inline-block; width: 100%;">
                                <img src="${API_HOST_1}${issue.image}" alt="Issue Evidence" style="width: 100%; max-height: 250px; object-fit: cover; display: block; cursor: pointer; transition: transform 0.2s;" onclick="window.open('${API_HOST_1}${issue.image}', '_blank')" title="Click to view full image in a new tab">
                            </div>
                        ` : `<p style="color: #94a3b8; font-style: italic; margin: 0; font-size: 0.9rem;">No photo evidence was attached to this issue.</p>`}
                    </div>
                </div>

                <hr style="border: 0; border-top: 1px solid rgba(62, 166, 255, 0.2); margin: 10px 0;">

                <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 15px;">
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <label style="color: #3ea6ff; font-size: 0.85rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em;">Update Status:</label>
                        <select id="status-${issue._id}" style="background: #111111; color: #ffffff; border: 1.5px solid #3ea6ff; padding: 8px 12px; border-radius: 6px; outline: none; cursor: pointer; font-family: inherit; font-size: 0.9rem; font-weight: 600; box-shadow: 0 0 8px rgba(62, 166, 255, 0.15);">
                            ${selectOptions}
                        </select>
                    </div>
                    <div style="margin-left: auto; display: flex; gap: 10px;">
                        <button onclick="updateStatus('${issue._id}', true, document.getElementById('status-${issue._id}').value, '${token}')" style="background: #198754; color: white; border: none; padding: 10px 20px; font-weight: bold; border-radius: 6px; cursor: pointer; transition: background 0.2s, box-shadow 0.2s; font-family: inherit; font-size: 0.9rem; box-shadow: 0 0 10px rgba(25, 135, 84, 0.45);">Update Status</button>
                        <button onclick="updateStatus('${issue._id}', false, 'Invalid', '${token}')" style="background: #dc3545; color: white; border: none; padding: 10px 20px; font-weight: bold; border-radius: 6px; cursor: pointer; transition: background 0.2s, box-shadow 0.2s; font-family: inherit; font-size: 0.9rem; box-shadow: 0 0 10px rgba(220, 53, 69, 0.45);">Mark Invalid</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function renderFeedbackReviewList(issues) {
    if (issues.length === 0) {
        feedbackReviewList.innerHTML = '<p style="color: #94a3b8; text-align: center; padding: 20px;">No citizen feedback has been submitted yet.</p>';
        return;
    }
    feedbackReviewList.innerHTML = issues.map(issue => {
        const f = issue.citizenFeedback;
        const statusColor = issue.status === 'Resolved' ? '#2ecc71' : '#ffa500'; 
        return `
            <div style="border: 1.5px solid #dc3545; padding: 20px; margin-bottom: 16px; border-radius: 12px; background: #000000; box-shadow: 0 0 15px rgba(220, 53, 69, 0.35), inset 0 0 5px rgba(220, 53, 69, 0.1); display: flex; flex-direction: column; gap: 10px; font-family: system-ui, -apple-system, sans-serif; color: #ffffff;">
                <h4 style="color:#ffffff; margin: 0; font-size: 1.15rem; font-weight: 700; text-shadow: 0 0 10px rgba(220, 53, 69, 0.5);">Feedback Received (ID: ${issue.trackingId})</h4>
                <p style="margin: 2px 0; font-size: 0.95rem; color: #e2e8f0;"><strong>Current Status:</strong> <span style="font-weight: bold; color: ${statusColor};">${issue.status}</span></p>
                <hr style="border: 0; border-top: 1px solid rgba(220, 53, 69, 0.2); margin: 10px 0;">
                <p style="margin: 2px 0; font-size: 1rem; color: #ffffff;"><strong>Rating:</strong> <span style="font-weight: bold; color: #2ecc71;">${f.rating} / 5 ⭐</span></p>
                <p style="margin: 5px 0 2px 0; font-size: 0.95rem; color: #e2e8f0; line-height: 1.5;"><strong>Comments:</strong> ${f.comments || '—'}</p>
                <p style="font-size: 0.75rem; color: #94a3b8; margin: 5px 0 0 0; text-align: right;">* Submitted on: ${new Date(f.submittedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}</p>
            </div>
        `;
    }).join('');
}

async function updateStatus(id, isValid, newStatus, token) {
    const updatePath = `/api/issues/${id}/status`; 
    try {
        const response = await apiFetch(updatePath, {
            method: 'PATCH', 
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ status: newStatus }) 
        });

        if (response.ok) {
            showSystemNotification(`Status updated successfully to ${newStatus}!`);
            loadIssuesForAdmin(token); 
        } else {
            const error = await response.json();
            showSystemNotification(`Failed to update status: ${error.message || 'Error occurred.'}`, 'error');
        }
    } catch (error) {
        showSystemNotification('Error communicating with the API.', 'error');
    }
}

const registerForm = document.getElementById("registerForm");
const regMessage = document.getElementById("regMessage");

if (registerForm) {
    let isOtpSent = false;
    let tempRegData = {};

    if (!document.getElementById("reg_name")) {
        registerForm.innerHTML = `
            <label for="reg_name">Full Name:</label>
            <input type="text" id="reg_name" required placeholder="Enter full name" autocomplete="name">
            <label for="reg_username">Username:</label>
            <input type="text" id="reg_username" required placeholder="Choose a username" autocomplete="username">
            <label for="reg_phone">Phone Number:</label>
            <input type="tel" id="reg_phone" required placeholder="e.g. +1234567890" autocomplete="tel">
            <label for="reg_email">Email Address:</label>
            <input type="email" id="reg_email" required placeholder="yourname@domain.com" autocomplete="email">
            <label for="reg_password">Password:</label>
            <input type="password" id="reg_password" required placeholder="Choose a secure password" autocomplete="new-password">
            <div id="otpSection" style="display: none; margin-top: 15px; border: 1px dashed #0077cc; padding: 15px; border-radius: 4px; background: #f0f7ff;">
                <label for="reg_otp" style="color: #0077cc; font-weight: bold; display: block; margin-bottom: 5px;">Enter Verification OTP:</label>
                <input type="text" id="reg_otp" placeholder="Enter 6-digit verification code" style="width: 100%; padding: 8px; box-sizing: border-box; border-radius: 4px; border: 1px solid #ccc;">
            </div>
            <button type="submit" id="regSubmitBtn" style="margin-top: 15px; width: 100%;">Send Verification OTP</button>
        `;
    }

    registerForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (regMessage) regMessage.textContent = "";
        const submitBtn = document.getElementById("regSubmitBtn");

        if (!isOtpSent) {
            if (regMessage) {
                regMessage.style.color = "blue";
                regMessage.textContent = "Processing and dispatching dynamic verification OTP...";
            }
            if (submitBtn) submitBtn.disabled = true;

            tempRegData = {
                name: document.getElementById("reg_name").value,
                username: document.getElementById("reg_username").value,
                phone: document.getElementById("reg_phone").value,
                email: document.getElementById("reg_email").value,
                password: document.getElementById("reg_password").value,
                role: 'citizen'
            };

            try {
                const response = await apiFetch('/api/register/request-otp', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(tempRegData)
                });
                const result = await response.json();

                if (response.ok) {
                    if (regMessage) {
                        regMessage.style.color = 'green';
                        regMessage.textContent = 'OTP dispatched successfully! Please check your email.';
                    }
                    showSystemNotification('OTP code sent successfully!');
                    document.getElementById("otpSection").style.display = "block";
                    document.getElementById("reg_otp").required = true;
                    
                    document.getElementById("reg_name").disabled = true;
                    document.getElementById("reg_username").disabled = true;
                    document.getElementById("reg_phone").disabled = true;
                    document.getElementById("reg_email").disabled = true;
                    document.getElementById("reg_password").disabled = true;

                    if (submitBtn) submitBtn.textContent = "Verify OTP & Complete Registration";
                    isOtpSent = true;
                } else {
                    if (regMessage) {
                        regMessage.style.color = 'red';
                        regMessage.textContent = result.message || 'Verification dispatch failed.';
                    }
                    showSystemNotification(result.message || 'Failed to dispatch OTP.', 'error');
                }
            } catch (error) {
                console.error('Registration OTP Network Error:', error);
                if (regMessage) {
                    regMessage.style.color = 'red';
                    regMessage.textContent = 'Could not connect to authentication services.';
                }
            } finally {
                if (submitBtn) submitBtn.disabled = false;
            }
        } else {
            if (regMessage) {
                regMessage.style.color = "blue";
                regMessage.textContent = "Verifying authentication code and generating credentials...";
            }
            if (submitBtn) submitBtn.disabled = true;
            const inputOtp = document.getElementById("reg_otp").value.trim();

            try {
                const response = await apiFetch('/api/register/verify-otp', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...tempRegData, otp: inputOtp })
                });
                const result = await response.json();

                if (response.ok) {
                    if (regMessage) {
                        regMessage.style.color = 'green';
                        regMessage.textContent = 'Verification successful! Account registered. Redirecting...';
                    }
                    showSystemNotification('Verification successful! Welcome to the civic platform.');
                    setTimeout(() => {
                        window.location.href = 'login.html';
                    }, 2000);
                } else {
                    if (regMessage) {
                        regMessage.style.color = 'red';
                        regMessage.textContent = result.message || 'Invalid or expired OTP.';
                    }
                    showSystemNotification(result.message || 'Invalid verification code.', 'error');
                }
            } catch (error) {
                console.error('OTP Verification Error:', error);
                if (regMessage) {
                    regMessage.style.color = 'red';
                    regMessage.textContent = 'Unable to establish secure validation handshake.';
                }
            } finally {
                if (submitBtn) submitBtn.disabled = false;
            }
        }
    });
}

const feedbackForm = document.getElementById("feedbackForm");
const loginPromptFeedback = document.getElementById("loginPromptFeedback");
const feedbackMessage = document.getElementById("feedbackMessage");

if (feedbackForm && loginPromptFeedback) {
    const token = localStorage.getItem('authToken');
    if (token) {
        feedbackForm.style.display = 'block';
        loginPromptFeedback.style.display = 'none';
    } else {
        feedbackForm.style.display = 'none';
        loginPromptFeedback.style.display = 'block';
    }

    feedbackForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (feedbackMessage) {
            feedbackMessage.textContent = "Submitting feedback...";
            feedbackMessage.style.color = 'blue';
        }

        const feedbackData = {
            trackingId: document.getElementById("feedbackId").value,
            rating: document.getElementById("rating").value,
            comments: document.getElementById("comments").value
        };

        try {
            const response = await apiFetch('/api/issues/feedback', { 
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('authToken')}` 
                },
                body: JSON.stringify(feedbackData)
            });

            const result = await response.json();

            if (response.ok) {
                if (feedbackMessage) {
                    feedbackMessage.style.color = 'green';
                    feedbackMessage.textContent = 'Feedback submitted successfully! Thank you for your input.';
                }
                showSystemNotification('Feedback logged successfully.');
                feedbackForm.reset();
            } else {
                if (feedbackMessage) {
                    feedbackMessage.style.color = 'red';
                    feedbackMessage.textContent = result.message || 'Error occurred.';
                }
                showSystemNotification(result.message || 'Failed to submit feedback.', 'error');
            }
        } catch (error) {
            console.error('Feedback Network Error:', error);
            if (feedbackMessage) {
                feedbackMessage.style.color = 'red';
                feedbackMessage.textContent = 'Could not connect to the server.';
            }
        }
    });
}

const trackForm = document.getElementById('trackForm');

if (trackForm) {
    trackForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('trackingId').value.trim();
        const statusDiv = document.getElementById('issueStatus');
        if (statusDiv) statusDiv.innerHTML = '<p>Loading status for ID: ' + id + '...</p>';

        try {
            const response = await apiFetch(`/api/issues/track/${id}?t=${Date.now()}`); 
            const result = await response.json();

            if (response.ok) {
                const statusColor = result.status === 'Pending' ? 'orange' : result.status === 'Resolved' ? 'green' : result.status === 'Invalid' ? 'red' : 'blue';
                const safeIssueType = (result.issueType || 'N/A').replace(/_/g, ' ');
                if (statusDiv) {
                    statusDiv.innerHTML = `
                        <h3>Issue Details (ID: ${result.trackingId})</h3>
                        <p><strong>Status:</strong> <span style="font-weight: bold; color: ${statusColor};">${result.status}</span></p>
                        <p><strong>Issue Type:</strong> ${safeIssueType}</p>
                        <p><strong>Routed To:</strong> ${result.department || 'N/A'}</p>
                        <hr>
                        <p><strong>Reported By:</strong> ${result.name || 'Anonymous'}</p>
                        <p><strong>Description:</strong> ${result.description || ''}</p>
                        <p><strong>Location:</strong> ${result.location || ''}</p>
                        <p><strong>Reported On:</strong> ${result.reportedAt ? new Date(result.reportedAt).toLocaleDateString() : '—'}</p>
                    `;
                }
            } else {
                if (statusDiv) statusDiv.innerHTML = `<p style="color:red;">Error: ${result.message || 'Complaint not found.'}</p>`;
            }
        } catch (error) {
            console.error('Tracking Network Error:', error);
            if (statusDiv) statusDiv.innerHTML = '<p style="color:red;">Could not connect to the server.</p>';
        }
    });
}

const userIssuesQueue = document.getElementById('userIssuesQueue');

if (userIssuesQueue) {
    const styleWelcomeBox = () => {
        const welcomeText = Array.from(document.querySelectorAll('h1, h2, h3, h5, div')).find(el => {
            const text = el.textContent || '';
            return text.trim().toLowerCase().indexOf('welcome back') !== -1 || text.trim().toLowerCase().indexOf('welcome,') !== -1;
        });
        
        if (welcomeText) {
            welcomeText.style.fontFamily = 'system-ui, -apple-system, sans-serif';
            welcomeText.style.fontWeight = '700';
            
            let container = welcomeText.parentElement;
            while (container && container !== document.body) {
                const classList = container.classList;
                const hasStyleAttr = container.hasAttribute('style');
                const styleString = hasStyleAttr ? container.getAttribute('style') : '';
                
                if (
                    container.tagName === 'MAIN' || 
                    classList.contains('container') || 
                    classList.contains('dashboard') || 
                    container.id === 'dashboard' ||
                    (hasStyleAttr && styleString.indexOf('background') !== -1)
                ) {
                    container.style.setProperty('background', '#000000', 'important');
                    container.style.setProperty('background-color', '#000000', 'important');
                    container.style.setProperty('border', '1.5px solid #3ea6ff', 'important');
                    container.style.setProperty('box-shadow', '0 0 20px rgba(62, 166, 255, 0.35), inset 0 0 10px rgba(34, 89, 136, 0.1)', 'important');
                    container.style.borderRadius = '16px';
                    container.style.padding = '30px';
                    
                    const textElements = container.querySelectorAll('p, span, div');
                    textElements.forEach(el => {
                        const elStyle = el.getAttribute('style') || '';
                        if (elStyle.indexOf('background') === -1 && el.id !== 'toast-container' && !el.closest('#toast-container')) {
                            const textVal = el.textContent || '';
                            if (textVal.indexOf('PENDING') === -1 && textVal.indexOf('RESOLVED') === -1 && textVal.indexOf('INVALID') === -1) {
                                el.style.color = '#e2e8f0';
                            }
                        }
                    });
                    break;
                }
                container = container.parentElement;
            }
            
            if (container) {
                const hrs = container.querySelectorAll('hr');
                hrs.forEach(hr => {
                    hr.style.borderColor = 'rgba(62, 166, 255, 0.2)';
                    hr.style.borderStyle = 'solid';
                });
            }
        }
    };

    const loadUserDashboard = async () => {
        const token = localStorage.getItem('authToken');
        try {
            const response = await apiFetch(`/api/issues/my-dashboard?t=${Date.now()}`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const issues = await response.json();
                userIssuesQueue.innerHTML = issues.map(issue => {
                    let badgeBg, badgeText, badgeBorder;
                    if (issue.status === 'Pending') {
                        badgeBg = '#2c1a04'; badgeText = '#ffa500'; badgeBorder = '#ffa500';
                    } else if (issue.status === 'Resolved') {
                        badgeBg = '#061c0f'; badgeText = '#2ecc71'; badgeBorder = '#2ecc71';
                    } else if (issue.status === 'Invalid') {
                        badgeBg = '#1c0606'; badgeText = '#e74c3c'; badgeBorder = '#e74c3c';
                    } else { 
                        badgeBg = '#04132c'; badgeText = '#3ea6ff'; badgeBorder = '#3ea6ff';
                    }

                    const safeIssueType = (issue.issueType || 'General').replace(/_/g, ' ');

                    return `
                        <div style="border: 1.5px solid #3ea6ff; padding: 20px; margin-bottom: 16px; border-radius: 12px; background: #000000; box-shadow: 0 0 15px rgba(62, 166, 255, 0.35), inset 0 0 5px rgba(62, 166, 255, 0.1); display: flex; flex-direction: column; gap: 10px; font-family: system-ui, -apple-system, sans-serif;">
                            <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 10px;">
                                <h4 style="margin: 0; color: #ffffff; font-size: 1.1em; font-weight: 600;">
                                    ${safeIssueType}
                                </h4>
                                <span style="font-size: 0.75rem; font-weight: 600; padding: 4px 10px; border-radius: 9999px; background: ${badgeBg}; color: ${badgeText}; border: 1px solid ${badgeBorder}; text-transform: uppercase; letter-spacing: 0.05em;">
                                    ${issue.status}
                                </span>
                            </div>
                            
                            <div style="color: #d5dfec; font-size: 0.95rem; line-height: 1.5; margin: 4px 0;">
                                <strong style="color: #3ea6ff; display: block; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 2px;">Details</strong>
                                ${issue.description || '—'}
                            </div>
                            
                            <div style="display: flex; flex-wrap: wrap; gap: 15px; font-size: 0.85rem; color: #94a3b8; border-top: 1px solid #1a1a1a; padding-top: 12px; margin-top: 4px;">
                                <div>
                                    <strong style="color: #3ea6ff;">Location:</strong> ${issue.location || '—'}
                                </div>
                                <div style="margin-left: auto;">
                                    <strong style="color: #94a3b8;">ID:</strong> <code style="background: #111111; padding: 2px 6px; border-radius: 4px; font-family: monospace; color: #3ea6ff; border: 1.5px solid #3ea6ff; box-shadow: 0 0 8px rgba(62, 166, 255, 0.2);">${issue.trackingId}</code>
                                </div>
                            </div>
                            
                            <div style="font-size: 0.8rem; color: #94a3b8; text-align: right; margin-top: -4px;">
                                Filed on ${issue.reportedAt ? new Date(issue.reportedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : '—'}
                            </div>
                        </div>
                    `;
                }).join('') || '<p style="color: #94a3b8; text-align: center; padding: 20px;">You haven\'t filed any complaints yet.</p>';
                
                styleWelcomeBox();
            } else {
                userIssuesQueue.innerHTML = '<p style="color:#e74c3c;">Failed to retrieve your history from the server.</p>';
            }
        } catch (err) {
            console.error('Dashboard Network Error:', err);
            userIssuesQueue.innerHTML = '<p style="color:#e74c3c;">Failed to sync account history.</p>';
        }
    };
    loadUserDashboard();
}