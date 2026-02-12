// Admin Dashboard Logic
let currentClientId = null;
const API_BASE = '/api';

// --- UI Elements ---
const clientList = document.getElementById('client-list');
const noSelection = document.getElementById('no-selection');
const clientDetails = document.getElementById('client-details');
const settingsForm = document.getElementById('settings-form');
const saveBtn = document.getElementById('save-btn');
const saveStatus = document.getElementById('save-status');

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    fetchClients();
});

// --- Fetch all clients ---
async function fetchClients() {
    try {
        // Since there's no "list all clients" endpoint in the snippets I saw, 
        // and it's a "simple UI", if we don't have a list endpoint, we might need to know the IDs.
        // HOWEVER, in most NestJS apps there's a GET /api/clients.
        // Let's assume there's a list endpoint or we'll need to add one.
        // Wait, I saw src/portal/clients.controller.ts and it ONLY had Post, Get :id, and Get :id/stats.
        // I should probably add a GET /api/clients to the controller to make this work.

        // Let's try to fetch, if it fails we'll know.
        const response = await fetch(`${API_BASE}/clients`);
        if (!response.ok) throw new Error('Failed to fetch clients');

        const clients = await response.json();
        renderClientList(clients);
    } catch (error) {
        console.error('Error fetching clients:', error);
        clientList.innerHTML = `<p class="error">Error loading clients. Make sure GET /api/clients exists.</p>`;
    }
}

function renderClientList(clients) {
    if (!clients || clients.length === 0) {
        clientList.innerHTML = '<p>No clients found.</p>';
        return;
    }

    clientList.innerHTML = '';
    clients.forEach(client => {
        const div = document.createElement('div');
        div.className = 'client-item';
        div.textContent = client.name;
        div.onclick = () => selectClient(client);
        clientList.appendChild(div);
    });
}

// --- Select and Load Client Details ---
async function selectClient(client) {
    currentClientId = client.id;

    // UI Feedback
    document.querySelectorAll('.client-item').forEach(el => el.classList.remove('active'));
    event.currentTarget.classList.add('active');

    noSelection.classList.add('hidden');
    clientDetails.classList.add('hidden');
    document.querySelector('.loader')?.remove();

    const loader = document.createElement('div');
    loader.className = 'loader';
    clientDetails.parentElement.appendChild(loader);

    try {
        // Fetch full details and stats
        const [detailsRes, statsRes] = await Promise.all([
            fetch(`${API_BASE}/clients/${client.id}`),
            fetch(`${API_BASE}/clients/${client.id}/stats`)
        ]);

        if (!detailsRes.ok || !statsRes.ok) throw new Error('Failed to load details');

        const details = await detailsRes.json();
        const stats = await statsRes.json();

        renderClientDetails(details, stats);
    } catch (error) {
        console.error('Error loading client details:', error);
        alert('Error loading client details');
    } finally {
        loader.remove();
        clientDetails.classList.remove('hidden');
    }
}

function renderClientDetails(details, stats) {
    document.getElementById('current-client-name').textContent = details.name;
    document.getElementById('current-client-status').textContent = details.status;

    // Stats
    document.getElementById('stat-total-invites').textContent = stats.stats.totalInvites;
    document.getElementById('stat-response-rate').textContent = `${stats.stats.responseRate.toFixed(1)}%`;
    document.getElementById('stat-avg-rating').textContent = stats.stats.averageRating.toFixed(1);

    // API Key
    const apiKeyEl = document.getElementById('client-api-key');
    if (details.apiKey) {
        apiKeyEl.textContent = details.apiKey;
        apiKeyEl.classList.remove('blurred');
    } else {
        apiKeyEl.textContent = 'No API Key generated (Old Client)';
    }

    // Form settings
    const s = details.settings || {};
    document.getElementById('companyDisplayName').value = s.companyDisplayName || '';
    document.getElementById('defaultLanguage').value = s.defaultLanguage || 'en';
    document.getElementById('reviewDelayDays').value = s.reviewDelayDays || 3;
    document.getElementById('followUpAfterHours').value = s.followUpAfterHours || 24;
    document.getElementById('autoSubmit').checked = !!s.autoSubmit;
    document.getElementById('useAiExtraction').checked = s.useAiExtraction !== false;
    document.getElementById('sendConfirmation').checked = s.sendConfirmation !== false;
}

// --- Save Settings ---
// --- Save Settings ---
settingsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentClientId) return;

    saveBtn.disabled = true;
    saveStatus.textContent = 'Saving...';
    saveStatus.className = '';

    const formData = new FormData(settingsForm);
    const settings = {
        companyDisplayName: formData.get('companyDisplayName'),
        defaultLanguage: formData.get('defaultLanguage'),
        reviewDelayDays: parseInt(formData.get('reviewDelayDays')),
        followUpAfterHours: parseInt(formData.get('followUpAfterHours')),
        autoSubmit: document.getElementById('autoSubmit').checked,
        useAiExtraction: document.getElementById('useAiExtraction').checked,
        sendConfirmation: document.getElementById('sendConfirmation').checked,
    };

    try {
        const response = await fetch(`${API_BASE}/clients/${currentClientId}/settings`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                // Note: In production you'd need the API key here
                // 'Authorization': 'Bearer YOUR_API_KEY'
            },
            body: JSON.stringify(settings)
        });

        if (!response.ok) throw new Error('Failed to save settings');

        saveStatus.textContent = 'Changes saved successfully!';
        saveStatus.className = 'success';
    } catch (error) {
        saveStatus.textContent = 'Error saving changes: ' + error.message;
        saveStatus.className = 'error';
    } finally {
        saveBtn.disabled = false;
        setTimeout(() => {
            if (saveStatus.className === 'success') saveStatus.textContent = '';
        }, 3000);
    }
});


// --- Add Client Modal Logic ---
const addClientBtn = document.getElementById('add-client-btn');
const addClientModal = document.getElementById('add-client-modal');
const closeModalBtn = document.getElementById('close-modal-btn');
const cancelModalBtn = document.getElementById('cancel-modal-btn');
const addClientForm = document.getElementById('add-client-form');

// Open Modal
addClientBtn.addEventListener('click', () => {
    addClientModal.classList.remove('hidden');
    document.getElementById('newClientName').focus();
});

// Close Modal
function closeAddModal() {
    addClientModal.classList.add('hidden');
    addClientForm.reset();
}

closeModalBtn.addEventListener('click', closeAddModal);
cancelModalBtn.addEventListener('click', closeAddModal);

// Close on click outside
addClientModal.addEventListener('click', (e) => {
    if (e.target === addClientModal) closeAddModal();
});

// Submit New Client
addClientForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const submitBtn = addClientForm.querySelector('button[type="submit"]');
    const originalBtnText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Creating...';

    const formData = new FormData(addClientForm);
    const newClient = {
        name: formData.get('name'),
        slug: formData.get('slug')
    };

    try {
        const response = await fetch(`${API_BASE}/clients`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(newClient)
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || 'Failed to create client');
        }

        // Success
        closeAddModal();
        fetchClients(); // Refresh list

        // Optional: Auto-select new client
        const createdClient = await response.json();
        // We could implement auto-select logic here if needed

    } catch (error) {
        alert('Error creating client: ' + error.message);
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalBtnText;
    }
});

// Auto-generate slug from name
document.getElementById('newClientName').addEventListener('input', (e) => {
    const name = e.target.value;
    const slug = name.toLowerCase()
        .replace(/[^a-z0-9]+/g, '-') // Replace non-alphanumeric with hyphens
        .replace(/^-+|-+$/g, ''); // Remove leading/trailing hyphens

    document.getElementById('newClientSlug').value = slug;
});

// Copy API Key
document.getElementById('copy-api-key').addEventListener('click', () => {
    const apiKey = document.getElementById('client-api-key').textContent;
    if (!apiKey || apiKey.includes('No API Key') || apiKey === 'Loading...') return;

    navigator.clipboard.writeText(apiKey).then(() => {
        const btn = document.getElementById('copy-api-key');
        const originalHtml = btn.innerHTML;

        // Show checkmark
        btn.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#25d366" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
        setTimeout(() => btn.innerHTML = originalHtml, 2000);
    });
});

// Global Settings Modal
const globalSettingsBtn = document.getElementById('global-settings-btn');
const globalSettingsModal = document.getElementById('global-settings-modal');
const closeGlobalModalBtn = document.getElementById('close-global-modal-btn');
const cancelGlobalModalBtn = document.getElementById('cancel-global-modal-btn');
const globalSettingsForm = document.getElementById('global-settings-form');

const openGlobalModal = async () => {
    globalSettingsModal.classList.remove('hidden');
    // Load current config
    try {
        const response = await fetch(`${API_BASE}/global-config`);
        if (response.ok) {
            const config = await response.json();
            Object.keys(config).forEach(key => {
                const el = document.getElementById(key);
                if (el) el.value = config[key];
            });
        }
    } catch (error) {
        console.error('Error loading global config:', error);
    }
};

const closeGlobalModal = () => globalSettingsModal.classList.add('hidden');

if (globalSettingsBtn) globalSettingsBtn.addEventListener('click', openGlobalModal);
if (closeGlobalModalBtn) closeGlobalModalBtn.addEventListener('click', closeGlobalModal);
if (cancelGlobalModalBtn) cancelGlobalModalBtn.addEventListener('click', closeGlobalModal);

if (globalSettingsForm) {
    globalSettingsForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = new FormData(globalSettingsForm);
        const configs = {};
        formData.forEach((value, key) => {
            if (value) configs[key] = value;
        });

        try {
            const response = await fetch(`${API_BASE}/global-config`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(configs)
            });

            if (response.ok) {
                alert('Platform settings saved successfully!');
                closeGlobalModal();
            } else {
                throw new Error('Failed to save settings');
            }
        } catch (error) {
            alert('Error saving settings: ' + error.message);
        }
    });
}

// Send Test Invite
const sendTestBtn = document.getElementById('send-test-btn');
if (sendTestBtn) {
    sendTestBtn.addEventListener('click', async () => {
        const phone = document.getElementById('testPhone').value;
        const name = document.getElementById('testName').value;
        const statusEl = document.getElementById('test-status');

        if (!phone) {
            alert('Please enter a phone number');
            return;
        }

        statusEl.textContent = 'Sending...';
        statusEl.className = '';

        try {
            const response = await fetch(`${API_BASE}/api/invites/send`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${currentClient.apiKey}`
                },
                body: JSON.stringify({
                    clientId: currentClient.id,
                    customer: { phone, name: name || 'Test User' }
                })
            });

            if (response.ok) {
                statusEl.textContent = 'Success! Check WhatsApp.';
                statusEl.className = 'success';
            } else {
                const err = await response.json();
                throw new Error(err.message || 'Failed to send');
            }
        } catch (error) {
            statusEl.textContent = 'Error: ' + error.message;
            statusEl.className = 'error';
        }
    });
}

