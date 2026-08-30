document.addEventListener('DOMContentLoaded', () => {

    const CATEGORY_DOCUMENTS = {
        "Health Insurance": ["Medical Bill", "Discharge Summary", "ID Proof"],
        "Vehicle Insurance": ["Driving License", "Vehicle RC", "FIR / Incident Report"],
        "Travel Insurance": ["Ticket", "Travel Proof", "Incident Report"],
        "Property Insurance": ["Property Document", "Damage Proof", "Incident Report"]
    };

    const navbar = document.getElementById('navbar');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 30) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    });

    const sections = document.querySelectorAll('section[id]');
    window.addEventListener('scroll', () => {
        const scrollY = window.pageYOffset;
        sections.forEach(current => {
            const sectionHeight = current.offsetHeight;
            const sectionTop = current.offsetTop - 120;
            const sectionId = current.getAttribute('id');
            const navLink = document.querySelector(`.nav-menu a[href*=${sectionId}]`);

            if (navLink) {
                if (scrollY > sectionTop && scrollY <= sectionTop + sectionHeight) {
                    navLink.classList.add('active');
                } else {
                    navLink.classList.remove('active');
                }
            }
        });
    });

    const claimTypeSelect = document.getElementById('claim_type');
    const docCheckboxesContainer = document.getElementById('dynamic-doc-checkboxes');

    function updateDocumentCheckboxes() {
        if (!claimTypeSelect || !docCheckboxesContainer) return;
        const selectedCategory = claimTypeSelect.value;
        const docs = CATEGORY_DOCUMENTS[selectedCategory] || [];

        docCheckboxesContainer.innerHTML = docs.map((doc, idx) => `
            <label class="checkbox-card">
                <input type="checkbox" name="documents" value="${doc}" ${idx === 0 ? 'checked' : ''}>
                <span>${doc}</span>
            </label>
        `).join('');
    }

    if (claimTypeSelect) {
        claimTypeSelect.addEventListener('change', updateDocumentCheckboxes);
        updateDocumentCheckboxes();
    }

    const incidentDateInput = document.getElementById('incident_date');
    if (incidentDateInput) {
        const today = new Date().toISOString().split('T')[0];
        incidentDateInput.value = today;
    }

    const btnRunDemo = document.getElementById('btn-run-demo');
    const stepsContainer = document.getElementById('demo-steps-container');
    const resultBox = document.getElementById('demo-result-box');
    const demoStatusPill = document.getElementById('demo-engine-status');

    if (btnRunDemo) {
        btnRunDemo.addEventListener('click', () => {
            btnRunDemo.disabled = true;
            btnRunDemo.style.opacity = '0.7';
            demoStatusPill.textContent = 'RUNNING AI RULES...';
            demoStatusPill.style.background = 'rgba(245, 158, 11, 0.2)';
            demoStatusPill.style.color = '#f59e0b';

            resultBox.classList.add('hidden');
            stepsContainer.innerHTML = '';

            const demoSequence = [
                { icon: '🔍', title: 'Ingesting Claim Payload', desc: 'Parsing Rahul Kumar (Health Insurance, ₹85,000)...' },
                { icon: '📄', title: 'Document Understanding OCR', desc: 'Medical Bill: Verified | ID Proof: Verified' },
                { icon: '⚠️', title: 'Exception Detection Triggered', desc: 'Missing mandatory evidence: Discharge Summary!' },
                { icon: '🧮', title: 'Risk Score Matrix Calculated', desc: 'Base +15 (Amount > ₹50k) + 5 (Health) + 20 (Missing Doc) = 40 pts' },
                { icon: '⚡', title: 'Formulating Next-Best Action', desc: 'Determined path: Request Additional Documents from claimant.' }
            ];

            let delay = 0;
            demoSequence.forEach((step, index) => {
                delay += 600;
                setTimeout(() => {
                    const stepEl = document.createElement('div');
                    stepEl.className = 'step-item';
                    stepEl.innerHTML = `
                        <span class="step-icon">${step.icon}</span>
                        <div class="step-content">
                            <div class="step-title">${step.title}</div>
                            <div class="step-desc">${step.desc}</div>
                        </div>
                    `;
                    stepsContainer.appendChild(stepEl);

                    if (index === demoSequence.length - 1) {
                        setTimeout(() => {
                            resultBox.classList.remove('hidden');
                            demoStatusPill.textContent = 'ANALYSIS COMPLETE';
                            demoStatusPill.style.background = 'rgba(16, 185, 129, 0.2)';
                            demoStatusPill.style.color = '#10b981';
                            btnRunDemo.disabled = false;
                            btnRunDemo.style.opacity = '1';
                        }, 500);
                    }
                }, delay);
            });
        });
    }

    const claimForm = document.getElementById('claim-submission-form');
    const submitResultCard = document.getElementById('submit-result-card');
    const btnSubmitClaim = document.getElementById('btn-submit-claim');

    if (claimForm) {
        claimForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const textDefault = btnSubmitClaim.querySelector('.btn-text-default');
            const textLoading = btnSubmitClaim.querySelector('.btn-text-loading');
            textDefault.classList.add('hidden');
            textLoading.classList.remove('hidden');
            btnSubmitClaim.disabled = true;

            const selectedDocs = Array.from(document.querySelectorAll('input[name="documents"]:checked')).map(cb => cb.value);

            const payload = {
                customer_name: document.getElementById('customer_name').value.trim(),
                policy_number: document.getElementById('policy_number').value.trim(),
                claim_type: document.getElementById('claim_type').value,
                claim_amount: parseFloat(document.getElementById('claim_amount').value),
                incident_date: document.getElementById('incident_date').value,
                contact_number: document.getElementById('contact_number').value.trim(),
                documents: selectedDocs
            };

            try {
                const response = await fetch('/submit-claim', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                const data = await response.json();

                if (response.ok && data.success) {
                    const claim = data.claim;
                    document.getElementById('res-claim-id').textContent = claim.claim_number;

                    const riskBadge = document.getElementById('res-risk-badge');
                    riskBadge.textContent = `${claim.risk} RISK`;
                    riskBadge.className = `val badge-${claim.risk.toLowerCase()}`;

                    document.getElementById('res-risk-score').textContent = `${claim.risk_score} pts`;
                    document.getElementById('res-recommendation').textContent = claim.ai_recommendation;

                    const findingsList = document.getElementById('res-findings-list');
                    findingsList.innerHTML = claim.findings.map(f => `<li>${f}</li>`).join('');

                    submitResultCard.classList.remove('hidden');
                    submitResultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

                    showToast(`Claim ${claim.claim_number} successfully submitted & analyzed!`, 'success');

                    fetchDashboardClaims();

                    const trackInput = document.getElementById('track-input');
                    if (trackInput) trackInput.value = claim.claim_number;
                } else {
                    showToast(data.error || 'Failed to submit claim.', 'error');
                }
            } catch (err) {
                console.error(err);
                showToast('Backend connection error. Please try again.', 'error');
            } finally {
                textDefault.classList.remove('hidden');
                textLoading.classList.add('hidden');
                btnSubmitClaim.disabled = false;
            }
        });
    }

    const btnTrackNewClaim = document.getElementById('btn-track-new-claim');
    if (btnTrackNewClaim) {
        btnTrackNewClaim.addEventListener('click', () => {
            const trackSection = document.getElementById('track-claim');
            if (trackSection) {
                trackSection.scrollIntoView({ behavior: 'smooth' });
                const btnSearch = document.getElementById('btn-search-claim');
                if (btnSearch) btnSearch.click();
            }
        });
    }

    const btnSearchClaim = document.getElementById('btn-search-claim');
    const trackInput = document.getElementById('track-input');
    const trackDisplayPanel = document.getElementById('track-display-panel');
    const trackErrorPanel = document.getElementById('track-error-panel');

    async function searchClaim(claimId) {
        if (!claimId) return;

        try {
            const response = await fetch(`/claim/${encodeURIComponent(claimId)}`);
            const data = await response.json();

            if (response.ok && data.claim) {
                const c = data.claim;
                trackErrorPanel.classList.add('hidden');
                trackDisplayPanel.classList.remove('hidden');

                document.getElementById('track-claim-num').textContent = c.claim_number;
                document.getElementById('track-cust-name').textContent = c.customer_name;
                document.getElementById('track-meta-info').textContent = `Policy: ${c.policy_number} • ${c.claim_type} • ₹${c.claim_amount.toLocaleString('en-IN')}`;

                const riskBadge = document.getElementById('track-risk-badge');
                riskBadge.textContent = `${c.risk} RISK`;
                riskBadge.className = `risk-badge badge-${c.risk.toLowerCase()}`;

                const statusBadge = document.getElementById('track-status-badge');
                statusBadge.textContent = c.status;

                document.getElementById('track-ai-rec').textContent = c.ai_recommendation;

                const findingsList = document.getElementById('track-findings');
                findingsList.innerHTML = c.findings.map(f => `<li>• ${f}</li>`).join('');

                updateStageTimeline(c.status);
            } else {
                trackDisplayPanel.classList.add('hidden');
                trackErrorPanel.classList.remove('hidden');
            }
        } catch (err) {
            console.error(err);
            trackDisplayPanel.classList.add('hidden');
            trackErrorPanel.classList.remove('hidden');
        }
    }

    function updateStageTimeline(status) {
        const stages = ['submitted', 'analysis', 'verification', 'officer', 'resolution'];

        stages.forEach(s => {
            const el = document.getElementById(`stage-${s}`);
            if (el) {
                el.classList.remove('active', 'complete');
            }
        });

        document.getElementById('stage-submitted').classList.add('complete');
        document.getElementById('stage-analysis').classList.add('complete');

        if (status === 'Pending') {
            document.getElementById('stage-verification').classList.add('active');
        } else if (status === 'Under Review') {
            document.getElementById('stage-verification').classList.add('complete');
            document.getElementById('stage-officer').classList.add('active');
        } else if (status === 'Approved' || status === 'Rejected') {
            document.getElementById('stage-verification').classList.add('complete');
            document.getElementById('stage-officer').classList.add('complete');
            document.getElementById('stage-resolution').classList.add('complete');
        }
    }

    if (btnSearchClaim && trackInput) {
        btnSearchClaim.addEventListener('click', () => {
            searchClaim(trackInput.value.trim());
        });

        trackInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                searchClaim(trackInput.value.trim());
            }
        });
    }

    document.querySelectorAll('.chip-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-id');
            if (trackInput) {
                trackInput.value = `#CP-${id}`;
                searchClaim(`#CP-${id}`);
            }
        });
    });

    const dashTableBody = document.getElementById('dash-table-body');
    const btnRefreshDash = document.getElementById('btn-refresh-dash');

    async function fetchDashboardClaims() {
        if (!dashTableBody) return;

        try {
            const response = await fetch('/claims');
            const data = await response.json();

            if (response.ok && data.claims) {
                renderDashboard(data.claims);
            }
        } catch (err) {
            console.error('Error fetching dashboard claims:', err);
        }
    }

    function renderDashboard(claims) {
        const total = claims.length;
        const pending = claims.filter(c => c.status === 'Pending').length;
        const approved = claims.filter(c => c.status === 'Approved').length;
        const reviewOrRejected = claims.filter(c => c.status === 'Rejected' || c.status === 'Under Review').length;

        document.getElementById('dash-total-claims').textContent = total;
        document.getElementById('dash-pending-claims').textContent = pending;
        document.getElementById('dash-approved-claims').textContent = approved;
        document.getElementById('dash-review-claims').textContent = reviewOrRejected;

        if (claims.length === 0) {
            dashTableBody.innerHTML = `<tr><td colspan="8" class="text-center py-4">No active claims found in database.</td></tr>`;
            return;
        }

        dashTableBody.innerHTML = claims.map(c => `
            <tr>
                <td><strong>${c.claim_number}</strong></td>
                <td>
                    <div><strong>${c.customer_name}</strong></div>
                    <div style="font-size: 0.75rem; color: #64748b;">${c.policy_number}</div>
                </td>
                <td>${c.claim_type}</td>
                <td><strong>₹${c.claim_amount.toLocaleString('en-IN')}</strong></td>
                <td><span class="risk-badge badge-${c.risk.toLowerCase()}">${c.risk}</span></td>
                <td style="max-width: 220px; font-size: 0.8rem;">${c.ai_recommendation}</td>
                <td>
                    <span class="status-pill status-${c.status.toLowerCase().replace(/\s+/g, '-')}">
                        ${c.status}
                    </span>
                </td>
                <td>
                    <div class="table-actions">
                        <button type="button" class="action-btn btn-approve" onclick="updateDecision(${c.id}, 'Approved')">Approve</button>
                        <button type="button" class="action-btn btn-review" onclick="updateDecision(${c.id}, 'Under Review')">Review</button>
                        <button type="button" class="action-btn btn-reject" onclick="updateDecision(${c.id}, 'Rejected')">Reject</button>
                    </div>
                </td>
            </tr>
        `).join('');
    }

    window.updateDecision = async function(claimId, decisionState) {
        try {
            const response = await fetch(`/claim/${claimId}/decision`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ decision: decisionState })
            });

            const data = await response.json();

            if (response.ok && data.success) {
                showToast(`Claim status updated to "${decisionState}"`, 'success');
                fetchDashboardClaims();

                if (trackInput && trackInput.value) {
                    searchClaim(trackInput.value.trim());
                }
            } else {
                showToast(data.error || 'Failed to update claim decision.', 'error');
            }
        } catch (err) {
            console.error(err);
            showToast('Failed to update decision state.', 'error');
        }
    };

    if (btnRefreshDash) {
        btnRefreshDash.addEventListener('click', () => {
            fetchDashboardClaims();
            showToast('Dashboard queue refreshed', 'info');
        });
    }

    fetchDashboardClaims();
    searchClaim('#CP-101');

    function showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;

        let icon = 'ℹ️';
        if (type === 'success') icon = '✅';
        if (type === 'error') icon = '⚠️';

        toast.innerHTML = `<span>${icon}</span><span>${message}</span>`;
        container.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(10px)';
            setTimeout(() => toast.remove(), 300);
        }, 3500);
    }

});
