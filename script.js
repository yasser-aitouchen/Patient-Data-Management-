/**
 * Patient Management System - JavaScript
 * Handles all frontend functionality and API interactions
 * 
 * @author Yasser
 * @version 1.0
 */

// ===== CONFIGURATION & GLOBALS =====
const CONFIG = {
    API_BASE: 'api.php',
    SEARCH_DEBOUNCE_DELAY: 500,
    ALERT_AUTO_HIDE_DELAY: 5000,
    MIN_SEARCH_LENGTH: 2
};

let searchTimeout = null;

// ===== INITIALIZATION =====

/**
 * Initialize the application when DOM is loaded
 */
document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 Initializing Patient Management System...');
    initializeApp();
    setupEventListeners();
    console.log('✅ Application initialized successfully');
});

/**
 * Initialize the application
 */
function initializeApp() {
    checkDatabaseConnection();
    loadInitialData();
}

/**
 * Setup all event listeners
 */
function setupEventListeners() {
    // Form submission
    const patientForm = document.getElementById('patientForm');
    if (patientForm) {
        patientForm.addEventListener('submit', handleFormSubmission);
    }
    
    // Search functionality
    const searchInput = document.getElementById('searchName');
    if (searchInput) {
        searchInput.addEventListener('input', handleSearchInput);
        searchInput.addEventListener('keypress', handleSearchKeypress);
        searchInput.addEventListener('focus', clearSearchAlerts);
    }
    
    // Search button
    const searchBtn = document.getElementById('searchBtn');
    if (searchBtn) {
        searchBtn.addEventListener('click', searchPatients);
    }
    
    // Clear alerts when user interacts with form
    const formInputs = document.querySelectorAll('#patientForm input, #patientForm select, #patientForm textarea');
    formInputs.forEach(input => {
        input.addEventListener('input', clearAddAlerts);
    });
}

// ===== DATABASE CONNECTION MANAGEMENT =====

/**
 * Check database connection status
 */
async function checkDatabaseConnection() {
    try {
        console.log('🔍 Checking database connection...');
        const response = await fetch(`${CONFIG.API_BASE}?action=all`);
        const data = await response.json();
        
        if (data.success) {
            updateConnectionStatus('online', '🟢 Database Connected');
            console.log('✅ Database connection successful');
            return true;
        } else {
            updateConnectionStatus('offline', '🔴 Database Error');
            console.error('❌ Database error:', data.error);
            return false;
        }
    } catch (error) {
        updateConnectionStatus('offline', '🔴 Connection Failed');
        console.error('❌ Connection check failed:', error);
        return false;
    }
}

/**
 * Update connection status indicator
 * @param {string} status - 'online' or 'offline'
 * @param {string} message - Status message to display
 */
function updateConnectionStatus(status, message) {
    const indicator = document.getElementById('statusIndicator');
    if (indicator) {
        indicator.className = `status-indicator status-${status}`;
        indicator.textContent = message;
    }
}

/**
 * Load initial data (if needed)
 */
function loadInitialData() {
    // Reserved for future use - could load recent patients, statistics, etc.
    console.log('📊 Initial data loading complete');
}

// ===== PATIENT REGISTRATION =====

/**
 * Handle form submission for patient registration
 * @param {Event} event - Form submission event
 */
async function handleFormSubmission(event) {
    event.preventDefault();
    console.log('📝 Processing patient registration...');
    
    const submitBtn = document.getElementById('submitBtn');
    const originalText = submitBtn.textContent;
    
    try {
        // Set loading state
        setButtonLoading(submitBtn, 'Registering...');
        
        // Extract and validate form data
        const formData = new FormData(event.target);
        const patientData = extractPatientData(formData);
        
        if (!validatePatientData(patientData)) {
            return;
        }
        
        // Send to API
        const result = await addPatientToDatabase(patientData);
        
        if (result.success) {
            showAlert('addAlert', 
                `✅ Patient "${patientData.fullName}" has been successfully registered!`, 
                'success'
            );
            event.target.reset();
            console.log('✅ Patient registered successfully:', result);
            
            // Update connection status
            updateConnectionStatus('online', '🟢 Database Connected');
            
        } else {
            showAlert('addAlert', result.error || '❌ Failed to register patient.', 'error');
            console.error('❌ Registration failed:', result.error);
        }
        
    } catch (error) {
        handleNetworkError('addAlert', error);
    } finally {
        resetButton(submitBtn, originalText);
    }
}

/**
 * Extract patient data from form
 * @param {FormData} formData - Form data object
 * @returns {Object} Patient data object
 */
function extractPatientData(formData) {
    return {
        fullName: formData.get('fullName')?.trim() || '',
        age: parseInt(formData.get('age')) || 0,
        cancerType: formData.get('cancerType') || '',
        dietRestrictions: formData.get('dietRestrictions')?.trim() || '',
        extra: formData.get('extra')?.trim() || ''
    };
}

/**
 * Validate patient data on the client side
 * @param {Object} patientData - Patient data to validate
 * @returns {boolean} True if valid, false otherwise
 */
function validatePatientData(patientData) {
    const errors = [];
    
    // Required field validation
    if (!patientData.fullName) {
        errors.push('Full name is required');
    }
    
    if (!patientData.age || patientData.age < 1 || patientData.age > 120) {
        errors.push('Age must be between 1 and 120');
    }
    
    if (!patientData.cancerType) {
        errors.push('Cancer type is required');
    }
    
    // Additional validation rules
    if (patientData.fullName.length < 2) {
        errors.push('Full name must be at least 2 characters');
    }
    
    if (errors.length > 0) {
        showAlert('addAlert', '❌ ' + errors.join(', '), 'error');
        console.warn('❌ Validation failed:', errors);
        return false;
    }
    
    return true;
}

/**
 * Add patient to database via API
 * @param {Object} patientData - Patient data to add
 * @returns {Promise<Object>} API response
 */
async function addPatientToDatabase(patientData) {
    const response = await fetch(`${CONFIG.API_BASE}?action=add`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(patientData)
    });

    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }

    return await response.json();
}

// ===== PATIENT SEARCH =====

/**
 * Handle search input changes with debouncing
 * @param {Event} event - Input event
 */
function handleSearchInput(event) {
    clearTimeout(searchTimeout);
    const searchTerm = event.target.value.trim();
    
    if (searchTerm.length >= CONFIG.MIN_SEARCH_LENGTH) {
        // Debounce search requests
        searchTimeout = setTimeout(() => {
            if (event.target.value.trim() === searchTerm) {
                console.log('🔍 Performing auto-search for:', searchTerm);
                searchPatients();
            }
        }, CONFIG.SEARCH_DEBOUNCE_DELAY);
    } else if (searchTerm.length === 0) {
        clearSearchResults();
        clearSearchAlerts();
    }
}

/**
 * Handle keypress events in search input
 * @param {Event} event - Keypress event
 */
function handleSearchKeypress(event) {
    if (event.key === 'Enter') {
        clearTimeout(searchTimeout);
        console.log('🔍 Manual search triggered');
        searchPatients();
    }
}

/**
 * Search for patients by name
 */
async function searchPatients() {
    const searchTerm = document.getElementById('searchName').value.trim();
    const resultsContainer = document.getElementById('searchResults');
    const loadingIndicator = document.getElementById('loadingIndicator');
    const searchBtn = document.getElementById('searchBtn');
    
    if (!searchTerm) {
        showAlert('searchAlert', '⚠️ Please enter a patient name to search.', 'error');
        return;
    }

    console.log('🔍 Searching for patients:', searchTerm);

    try {
        // Show loading state
        showLoadingState(loadingIndicator, resultsContainer, searchBtn);
        
        // Make API request
        const result = await searchPatientsInDatabase(searchTerm);
        
        // Process results
        if (result.success) {
            displaySearchResults(result.patients, searchTerm, resultsContainer);
            updateConnectionStatus('online', '🟢 Database Connected');
            console.log('✅ Search completed:', result.count, 'patients found');
        } else {
            showAlert('searchAlert', result.error || '❌ Search failed.', 'error');
            console.error('❌ Search failed:', result.error);
        }
        
    } catch (error) {
        handleNetworkError('searchAlert', error);
    } finally {
        hideLoadingState(loadingIndicator, searchBtn);
    }
}

/**
 * Search patients in database via API
 * @param {string} searchTerm - Term to search for
 * @returns {Promise<Object>} API response
 */
async function searchPatientsInDatabase(searchTerm) {
    const response = await fetch(
        `${CONFIG.API_BASE}?action=search&term=${encodeURIComponent(searchTerm)}`
    );
    
    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    return await response.json();
}

/**
 * Display search results in the UI
 * @param {Array} patients - Array of patient objects
 * @param {string} searchTerm - Original search term
 * @param {HTMLElement} container - Results container element
 */
function displaySearchResults(patients, searchTerm, container) {
    if (patients.length === 0) {
        container.innerHTML = `
            <div class="no-results">
                <h3>No patients found</h3>
                <p>No patients found matching "${searchTerm}"</p>
                <small>Try searching with a different name or partial name</small>
            </div>
        `;
        showAlert('searchAlert', `❌ No patients found matching "${searchTerm}".`, 'error');
    } else {
        container.innerHTML = patients.map(patient => createPatientCard(patient)).join('');
        showAlert('searchAlert', 
            `✅ Found ${patients.length} patient${patients.length > 1 ? 's' : ''} matching "${searchTerm}".`, 
            'success'
        );
    }
}

/**
 * Create HTML for a patient card
 * @param {Object} patient - Patient data object
 * @returns {string} HTML string for patient card
 */
function createPatientCard(patient) {
    const dateAdded = formatDate(patient.date_added);
    const dietRestrictions = patient.diet_restrictions || 'None specified';
    const extraNotes = patient.extra ? 
        `<div class="patient-extra">
            <span class="info-label">Additional Notes:</span> ${escapeHtml(patient.extra)}
        </div>` : '';

    return `
        <div class="patient-card" style="animation: slideInUp 0.3s ease;">
            <h3>${escapeHtml(patient.full_name)}</h3>
            <div class="patient-info">
                <div class="info-item">
                    <span class="info-label">Age:</span> ${patient.age} years
                </div>
                <div class="info-item">
                    <span class="info-label">Cancer Type:</span> ${escapeHtml(patient.cancer_type)}
                </div>
                <div class="info-item">
                    <span class="info-label">Diet Restrictions:</span> ${escapeHtml(dietRestrictions)}
                </div>
                <div class="info-item">
                    <span class="info-label">Date Added:</span> ${dateAdded}
                </div>
            </div>
            ${extraNotes}
        </div>
    `;
}

// ===== UI HELPER FUNCTIONS =====

/**
 * Show loading state for search
 * @param {HTMLElement} loadingIndicator - Loading element
 * @param {HTMLElement} resultsContainer - Results container
 * @param {HTMLElement} searchBtn - Search button
 */
function showLoadingState(loadingIndicator, resultsContainer, searchBtn) {
    if (loadingIndicator) {
        loadingIndicator.classList.add('show');
    }
    if (resultsContainer) {
        resultsContainer.innerHTML = '';
    }
    if (searchBtn) {
        searchBtn.disabled = true;
        searchBtn.textContent = 'Searching...';
    }
}

/**
 * Hide loading state for search
 * @param {HTMLElement} loadingIndicator - Loading element
 * @param {HTMLElement} searchBtn - Search button
 */
function hideLoadingState(loadingIndicator, searchBtn) {
    if (loadingIndicator) {
        loadingIndicator.classList.remove('show');
    }
    if (searchBtn) {
        searchBtn.disabled = false;
        searchBtn.textContent = 'Search';
    }
}

/**
 * Set button to loading state
 * @param {HTMLElement} button - Button element
 * @param {string} loadingText - Text to show during loading
 */
function setButtonLoading(button, loadingText) {
    if (button) {
        button.disabled = true;
        button.textContent = loadingText;
    }
}

/**
 * Reset button to original state
 * @param {HTMLElement} button - Button element
 * @param {string} originalText - Original button text
 */
function resetButton(button, originalText) {
    if (button) {
        button.disabled = false;
        button.textContent = originalText;
    }
}

/**
 * Display alert message
 * @param {string} containerId - ID of alert container
 * @param {string} message - Alert message
 * @param {string} type - Alert type ('success' or 'error')
 */
function showAlert(containerId, message, type) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = `
        <div class="alert alert-${type}">
            ${escapeHtml(message)}
        </div>
    `;
    
    // Trigger show animation
    setTimeout(() => {
        const alert = container.querySelector('.alert');
        if (alert) {
            alert.classList.add('show');
        }
    }, 10);
    
    // Auto-hide alert
    setTimeout(() => {
        container.innerHTML = '';
    }, CONFIG.ALERT_AUTO_HIDE_DELAY);
}

/**
 * Clear search results
 */
function clearSearchResults() {
    const resultsContainer = document.getElementById('searchResults');
    if (resultsContainer) {
        resultsContainer.innerHTML = '';
    }
}

/**
 * Clear add patient alerts
 */
function clearAddAlerts() {
    const alertContainer = document.getElementById('addAlert');
    if (alertContainer) {
        alertContainer.innerHTML = '';
    }
}

/**
 * Clear search alerts
 */
function clearSearchAlerts() {
    const alertContainer = document.getElementById('searchAlert');
    if (alertContainer) {
        alertContainer.innerHTML = '';
    }
}

// ===== ERROR HANDLING =====

/**
 * Handle network errors
 * @param {string} alertContainerId - ID of alert container
 * @param {Error} error - Error object
 */
function handleNetworkError(alertContainerId, error) {
    console.error('❌ Network error:', error);
    showAlert(alertContainerId, '🌐 Network error. Please check your connection.', 'error');
    updateConnectionStatus('offline', '🔴 Connection Failed');
}

// ===== UTILITY FUNCTIONS =====

/**
 * Escape HTML to prevent XSS attacks
 * @param {string} text - Text to escape
 * @returns {string} Escaped text
 */
function escapeHtml(text) {
    if (!text) return '';
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}

/**
 * Format date to readable string
 * @param {string} dateString - Date string from database
 * @returns {string} Formatted date
 */
function formatDate(dateString) {
    try {
        const date = new Date(dateString);
        return date.toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    } catch (error) {
        console.warn('⚠️ Date formatting error:', error);
        return dateString;
    }
}

/**
 * Debounce function to limit API calls
 * @param {Function} func - Function to debounce
 * @param {number} wait - Wait time in milliseconds
 * @param {boolean} immediate - Execute immediately
 * @returns {Function} Debounced function
 */
function debounce(func, wait, immediate) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            timeout = null;
            if (!immediate) func(...args);
        };
        const callNow = immediate && !timeout;
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
        if (callNow) func(...args);
    };
}

/**
 * Validate form fields in real-time
 * @param {HTMLElement} field - Form field to validate
 * @param {string} value - Field value
 * @returns {Object} Validation result
 */
function validateField(field, value) {
    const fieldName = field.name;
    let isValid = true;
    let message = '';

    switch (fieldName) {
        case 'fullName':
            if (!value || value.length < 2) {
                isValid = false;
                message = 'Name must be at least 2 characters';
            }
            break;
        case 'age':
            const age = parseInt(value);
            if (!age || age < 1 || age > 120) {
                isValid = false;
                message = 'Age must be between 1 and 120';
            }
            break;
        case 'cancerType':
            if (!value) {
                isValid = false;
                message = 'Please select a cancer type';
            }
            break;
    }

    // Update field styling
    field.classList.remove('error', 'success');
    if (value) {
        field.classList.add(isValid ? 'success' : 'error');
    }

    return { isValid, message };
}

// ===== ACCESSIBILITY ENHANCEMENTS =====

/**
 * Add keyboard navigation support
 */
function initializeAccessibility() {
    // Add keyboard navigation for patient cards
    document.addEventListener('keydown', function(event) {
        if (event.key === 'Tab' || event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            const cards = document.querySelectorAll('.patient-card');
            cards.forEach((card, index) => {
                card.setAttribute('tabindex', '0');
                card.addEventListener('keydown', function(e) {
                    if (e.key === 'ArrowDown' && index < cards.length - 1) {
                        cards[index + 1].focus();
                    } else if (e.key === 'ArrowUp' && index > 0) {
                        cards[index - 1].focus();
                    }
                });
            });
        }
    });

    // Add ARIA labels for better screen reader support
    const searchInput = document.getElementById('searchName');
    if (searchInput) {
        searchInput.setAttribute('aria-describedby', 'search-instructions');
        
        // Add search instructions for screen readers
        const instructions = document.createElement('div');
        instructions.id = 'search-instructions';
        instructions.className = 'sr-only';
        instructions.textContent = 'Type to search for patients by name. Results will appear automatically as you type.';
        searchInput.parentNode.appendChild(instructions);
    }
}

// ===== LOCAL STORAGE BACKUP (Optional) =====

/**
 * Save form data to localStorage for recovery
 * @param {Object} data - Form data to save
 */
function saveFormDataBackup(data) {
    try {
        localStorage.setItem('patientFormBackup', JSON.stringify(data));
    } catch (error) {
        console.warn('⚠️ Could not save form backup:', error);
    }
}

/**
 * Restore form data from localStorage
 * @returns {Object|null} Restored form data or null
 */
function restoreFormDataBackup() {
    try {
        const backup = localStorage.getItem('patientFormBackup');
        return backup ? JSON.parse(backup) : null;
    } catch (error) {
        console.warn('⚠️ Could not restore form backup:', error);
        return null;
    }
}

/**
 * Clear form data backup
 */
function clearFormDataBackup() {
    try {
        localStorage.removeItem('patientFormBackup');
    } catch (error) {
        console.warn('⚠️ Could not clear form backup:', error);
    }
}

// ===== PERFORMANCE MONITORING =====

/**
 * Simple performance monitoring
 */
const PerformanceMonitor = {
    timers: {},
    
    start(label) {
        this.timers[label] = performance.now();
    },
    
    end(label) {
        if (this.timers[label]) {
            const duration = performance.now() - this.timers[label];
            console.log(`⏱️ ${label}: ${duration.toFixed(2)}ms`);
            delete this.timers[label];
            return duration;
        }
    }
};

// ===== APPLICATION HEALTH CHECK =====

/**
 * Perform application health check
 */
async function performHealthCheck() {
    console.log('🏥 Performing application health check...');
    
    const checks = {
        databaseConnection: false,
        apiResponse: false,
        formElements: false,
        localStorage: false
    };

    // Database connection check
    checks.databaseConnection = await checkDatabaseConnection();

    // API response time check
    PerformanceMonitor.start('api-health-check');
    try {
        const response = await fetch(`${CONFIG.API_BASE}?action=all`);
        const duration = PerformanceMonitor.end('api-health-check');
        checks.apiResponse = response.ok && duration < 2000; // Less than 2 seconds
    } catch (error) {
        PerformanceMonitor.end('api-health-check');
        checks.apiResponse = false;
    }

    // Form elements check
    const requiredElements = [
        'patientForm', 'searchName', 'submitBtn', 'searchBtn'
    ];
    checks.formElements = requiredElements.every(id => 
        document.getElementById(id) !== null
    );

    // localStorage availability check
    try {
        localStorage.setItem('healthCheck', 'test');
        localStorage.removeItem('healthCheck');
        checks.localStorage = true;
    } catch (error) {
        checks.localStorage = false;
    }

    console.log('🏥 Health check results:', checks);
    return checks;
}

// ===== ENHANCED INITIALIZATION =====

/**
 * Enhanced initialization with health check
 */
async function enhancedInitialization() {
    console.log('🚀 Starting enhanced initialization...');
    
    // Perform health check
    const healthCheck = await performHealthCheck();
    
    // Initialize accessibility features
    initializeAccessibility();
    
    // Restore form data if available
    const formBackup = restoreFormDataBackup();
    if (formBackup) {
        console.log('📁 Form backup found, offering to restore...');
        // Note: In a real application, you might want to ask the user if they want to restore
    }
    
    // Log initialization complete
    console.log('✅ Enhanced initialization complete');
    console.log('📊 System Status:', {
        healthy: Object.values(healthCheck).every(check => check === true),
        details: healthCheck
    });
}

// Update the main initialization to use enhanced version
document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 Initializing Patient Management System...');
    initializeApp();
    setupEventListeners();
    enhancedInitialization();
    console.log('✅ Application initialized successfully');
});

// ===== ERROR BOUNDARY =====

/**
 * Global error handler
 */
window.addEventListener('error', function(event) {
    console.error('💥 Global error caught:', event.error);
    
    // Show user-friendly error message
    const errorDiv = document.createElement('div');
    errorDiv.className = 'alert alert-error';
    errorDiv.innerHTML = `
        <strong>⚠️ Application Error</strong><br>
        Something went wrong. Please refresh the page or contact support if the problem persists.
    `;
    
    // Add to top of page
    document.body.insertBefore(errorDiv, document.body.firstChild);
    
    // Auto-remove after 10 seconds
    setTimeout(() => {
        errorDiv.remove();
    }, 10000);
});

/**
 * Handle unhandled promise rejections
 */
window.addEventListener('unhandledrejection', function(event) {
    console.error('💥 Unhandled promise rejection:', event.reason);
    
    // Prevent the default browser behavior
    event.preventDefault();
    
    // Show error to user
    showAlert('searchAlert', '⚠️ An unexpected error occurred. Please try again.', 'error');
});

// ===== EXPORT FOR TESTING (if needed) =====

// Expose functions for testing in development
if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    window.PatientApp = {
        // Core functions
        searchPatients,
        addPatientToDatabase,
        checkDatabaseConnection,
        
        // Utility functions
        validatePatientData,
        formatDate,
        escapeHtml,
        
        // Performance monitoring
        PerformanceMonitor,
        
        // Health check
        performHealthCheck
    };
}