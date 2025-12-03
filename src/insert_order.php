<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: GET, POST");
header("Access-Control-Allow-Headers: Content-Type");

include_once 'connection.php';

$database = new Database();
$db = $database->getConnection();

$method = $_SERVER['REQUEST_METHOD'];
$input = json_decode(file_get_contents('php://input'), true);

switch($method) {
    case 'GET':
        getOrders($db);
        break;
    case 'POST':
        createOrder($db, $input);
        break;
    default:
        sendResponse(['success' => false, 'message' => 'Method not allowed'], 405);
}

function getOrders($db) {
    try {
        $query = "
            SELECT o.*, 
                   GROUP_CONCAT(CONCAT(oi.quantity, 'x ', mi.name, ' (', t.name, ')') SEPARATOR ', ') as items_description
            FROM orders o
            LEFT JOIN order_items oi ON o.id = oi.order_id
            LEFT JOIN menu_items mi ON oi.menu_item_id = mi.id
            LEFT JOIN tenants t ON oi.tenant_id = t.id
            GROUP BY o.id
            ORDER BY o.created_at DESC
            LIMIT 50
        ";
        
        $stmt = $db->prepare($query);
        $stmt->execute();
        
        $orders = [];
        while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
            // Get order items details
            $items_query = "
                SELECT oi.*, mi.name as item_name, t.name as tenant_name
                FROM order_items oi
                JOIN menu_items mi ON oi.menu_item_id = mi.id
                JOIN tenants t ON oi.tenant_id = t.id
                WHERE oi.order_id = :order_id
            ";
            $items_stmt = $db->prepare($items_query);
            $items_stmt->bindParam(':order_id', $row['id']);
            $items_stmt->execute();
            
            $items = [];
            while ($item_row = $items_stmt->fetch(PDO::FETCH_ASSOC)) {
                $items[] = [
                    'name' => $item_row['item_name'],
                    'tenant_name' => $item_row['tenant_name'],
                    'quantity' => (int)$item_row['quantity'],
                    'price' => (float)$item_row['price']
                ];
            }
            
            $orders[] = [
                'id' => (int)$row['id'],
                'customer_name' => $row['customer_name'],
                'table_number' => $row['table_number'],
                'notes' => $row['notes'],
                'total' => (float)$row['total'],
                'status' => $row['status'],
                'created_at' => $row['created_at'],
                'items' => $items
            ];
        }
        
        sendResponse([
            'success' => true,
            'data' => $orders
        ]);
        
    } catch (Exception $e) {
        sendResponse([
            'success' => false,
            'message' => 'Error fetching orders: ' . $e->getMessage()
        ], 500);
    }
}

function createOrder($db, $data) {
    try {
        $db->beginTransaction();
        
        // Validate required fields
        if (!isset($data['customer_name']) || !isset($data['table_number']) || !isset($data['items'])) {
            sendResponse(['success' => false, 'message' => 'Missing required fields'], 400);
        }
        
        // Calculate total
        $total = 0;
        foreach ($data['items'] as $item) {
            $total += $item['price'] * $item['quantity'];
        }
        
        // Insert order
        $query = "INSERT INTO orders (customer_name, table_number, notes, total) VALUES (:customer_name, :table_number, :notes, :total)";
        $stmt = $db->prepare($query);
        $stmt->bindParam(':customer_name', $data['customer_name']);
        $stmt->bindParam(':table_number', $data['table_number']);
        $stmt->bindParam(':notes', $data['notes']);
        $stmt->bindParam(':total', $total);
        $stmt->execute();
        
        $order_id = $db->lastInsertId();
        
        // Insert order items
        $query = "INSERT INTO order_items (order_id, menu_item_id, tenant_id, quantity, price) VALUES (:order_id, :menu_item_id, :tenant_id, :quantity, :price)";
        $stmt = $db->prepare($query);
        
        foreach ($data['items'] as $item) {
            $stmt->bindParam(':order_id', $order_id);
            $stmt->bindParam(':menu_item_id', $item['menu_item_id']);
            $stmt->bindParam(':tenant_id', $item['tenant_id']);
            $stmt->bindParam(':quantity', $item['quantity']);
            $stmt->bindParam(':price', $item['price']);
            $stmt->execute();
        }
        
        $db->commit();
        
        // Clear cart session
        session_start();
        unset($_SESSION['cart']);
        
        sendResponse([
            'success' => true,
            'message' => 'Order created successfully',
            'order_id' => $order_id
        ]);
        
    } catch (Exception $e) {
        $db->rollBack();
        sendResponse([
            'success' => false,
            'message' => 'Error creating order: ' . $e->getMessage()
        ], 500);
    }
}
?>