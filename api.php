<?php
// api.php - Backend API for patient management
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Database configuration
$host = 'localhost';
$dbname = 'patient_db';
$username = 'root';
$password = ''; // Default XAMPP MySQL password is empty

try {
    $pdo = new PDO("mysql:host=$host;dbname=$dbname", $username, $password);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Database connection failed: ' . $e->getMessage()]);
    exit();
}

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

switch($method) {
    case 'GET':
        if ($action === 'search') {
            searchPatients($pdo);
        } elseif ($action === 'all') {
            getAllPatients($pdo);
        } else {
            http_response_code(400);
            echo json_encode(['error' => 'Invalid action']);
        }
        break;
        
    case 'POST':
        if ($action === 'add') {
            addPatient($pdo);
        } else {
            http_response_code(400);
            echo json_encode(['error' => 'Invalid action']);
        }
        break;
        
    default:
        http_response_code(405);
        echo json_encode(['error' => 'Method not allowed']);
        break;
}

function addPatient($pdo) {
    $input = json_decode(file_get_contents('php://input'), true);
    
    // Validate input
    if (empty($input['fullName']) || empty($input['age']) || empty($input['cancerType'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Missing required fields']);
        return;
    }
    
    try {
        $stmt = $pdo->prepare("INSERT INTO patients (full_name, age, cancer_type, diet_restrictions, extra) VALUES (?, ?, ?, ?, ?)");
        $stmt->execute([
            $input['fullName'],
            $input['age'],
            $input['cancerType'],
            $input['dietRestrictions'] ?? '',
            $input['extra'] ?? ''
        ]);
        
        $patientId = $pdo->lastInsertId();
        echo json_encode([
            'success' => true,
            'message' => 'Patient added successfully',
            'patientId' => $patientId
        ]);
    } catch(PDOException $e) {
        http_response_code(500);
        echo json_encode(['error' => 'Failed to add patient: ' . $e->getMessage()]);
    }
}

function searchPatients($pdo) {
    $searchTerm = $_GET['term'] ?? '';
    
    if (empty($searchTerm)) {
        http_response_code(400);
        echo json_encode(['error' => 'Search term is required']);
        return;
    }
    
    try {
        $stmt = $pdo->prepare("SELECT * FROM patients WHERE full_name LIKE ? ORDER BY date_added DESC");
        $stmt->execute(['%' . $searchTerm . '%']);
        $patients = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        echo json_encode([
            'success' => true,
            'patients' => $patients,
            'count' => count($patients)
        ]);
    } catch(PDOException $e) {
        http_response_code(500);
        echo json_encode(['error' => 'Search failed: ' . $e->getMessage()]);
    }
}

function getAllPatients($pdo) {
    try {
        $stmt = $pdo->query("SELECT * FROM patients ORDER BY date_added DESC LIMIT 100");
        $patients = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        echo json_encode([
            'success' => true,
            'patients' => $patients,
            'count' => count($patients)
        ]);
    } catch(PDOException $e) {
        http_response_code(500);
        echo json_encode(['error' => 'Failed to fetch patients: ' . $e->getMessage()]);
    }
}
?>