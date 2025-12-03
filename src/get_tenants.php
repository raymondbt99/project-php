<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");

include_once 'connection.php';  // sudah ada sendResponse() dan class Database

try {
    $database = new Database();
    $db = $database->getConnection();

    $query = "
        SELECT 
            tenant_id, 
            name, 
            image, 
            floor, 
            size, 
            description, 
            status
        FROM tenants
        ORDER BY status DESC, name ASC
    ";

    $stmt = $db->prepare($query);
    $stmt->execute();

    $tenants = [];
    while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
        $tenants[] = [
            'tenant_id' => (int)$row['tenant_id'],
            'name' => $row['name'],
            'image' => $row['image'],
            'floor' => $row['floor'],
            'size' => $row['size'],
            'desc' => $row['description'],
            'status' => $row['status']
        ];
    }

    sendResponse(true, $tenants, '');

} catch (Exception $e) {
    sendResponse(false, null, 'Error fetching tenants: ' . $e->getMessage(), 500);
}
