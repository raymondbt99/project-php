<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");

include_once 'connection.php';

$database = new Database();
$db = $database->getConnection();

$tenant_id = isset($_GET['tenant_id']) ? $_GET['tenant_id'] : null;

try {
    if ($tenant_id) {
        $query = "SELECT * FROM menus WHERE tenant_id = :tenant_id ORDER BY category, name";
        $stmt = $db->prepare($query);
        $stmt->bindParam(':tenant_id', $tenant_id);
    } else {
        $query = "SELECT * FROM menus ORDER BY tenant_id, category, name";
        $stmt = $db->prepare($query);
    }
    
    $stmt->execute();
    
    $menus = [];
    while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
        $menus[] = [
            'menu_id' => (int)$row['menu_id'],
            'tenant_id' => (int)$row['tenant_id'],
            'name' => $row['name'],
            'desc' => $row['description'],
            'category' => $row['category'],
            'price' => (float)$row['price'],
            'image' => $row['image']
        ];
    }
    
    sendResponse(true, $menus, '');

} catch (Exception $e) {
    sendResponse(false, null, 'Error fetching tenants: ' . $e->getMessage(), 500);
}
