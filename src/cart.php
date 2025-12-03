<?php
session_start();

include_once 'connection.php';  // sudah termasuk sendResponse dan header CORS

$database = new Database();
$db = $database->getConnection();

$method = $_SERVER['REQUEST_METHOD'];
$input = json_decode(file_get_contents('php://input'), true);

switch ($method) {
    case 'GET':
        getCart();
        break;
    case 'POST':
        addToCart($db, $input);
        break;
    case 'PUT':
        updateCart($input);
        break;
    case 'DELETE':
        removeFromCart($input);
        break;
    default:
        sendResponse(false, null, 'Method not allowed', 405);
}

function getCart() {
    $cart = $_SESSION['cart'] ?? [];
    sendResponse(true, $cart, 'Data cart berhasil diambil');
}

function addToCart($db, $data) {
    if (!isset($data['menu_id'], $data['tenant_id'], $data['quantity'])) {
        sendResponse(false, null, 'Missing required fields', 400);
    }
    // Validasi sederhana tipe data
    if (!is_numeric($data['menu_id']) || !is_numeric($data['tenant_id']) || !is_numeric($data['quantity'])) {
        sendResponse(false, null, 'Invalid input types', 400);
    }

$query = "SELECT m.menu_id, m.name, m.price, m.image, t.name as tenant_name 
          FROM menus menu_id 
          JOIN tenants t ON menu_id.tenant_id = t.tenant_id 
          WHERE menu_id.menu_id = :menu_id AND t.tenant_id = :tenant_id";
$stmt = $db->prepare($query);
$stmt->bindParam(':menu_id', $data['menu_id'], PDO::PARAM_INT);
$stmt->bindParam(':tenant_id', $data['tenant_id'], PDO::PARAM_INT);
$stmt->execute();
$menu_item = $stmt->fetch(PDO::FETCH_ASSOC);


    if (!$menu_item) {
        sendResponse(false, null, 'Menu item not found', 404);
    }

    $cart_item = [
        'menu_id' => (int)$data['menu_id'],
        'tenant_id' => (int)$data['tenant_id'],
        'name' => $menu_item['name'],
        'price' => (float)$menu_item['price'],
        'image' => $menu_item['image'],
        'tenant_name' => $menu_item['tenant_name'],
        'quantity' => (int)$data['quantity']
    ];

    if (!isset($_SESSION['cart'])) {
        $_SESSION['cart'] = [];
    }

    $found = false;
    foreach ($_SESSION['cart'] as &$item) {
        if ($item['menu_id'] === $cart_item['menu_id'] && $item['tenant_id'] === $cart_item['tenant_id']) {
            $item['quantity'] += $cart_item['quantity'];
            $found = true;
            break;
        }
    }
    unset($item);

    if (!$found) {
        $_SESSION['cart'][] = $cart_item;
    }

    sendResponse(true, $_SESSION['cart'], 'Item berhasil ditambahkan ke keranjang');
}

function updateCart($data) {
    if (!isset($data['menu_id'], $data['tenant_id'], $data['quantity'])) {
        sendResponse(false, null, 'Missing required fields', 400);
    }
    if (!isset($_SESSION['cart']) || empty($_SESSION['cart'])) {
        sendResponse(false, null, 'Cart is empty', 404);
    }

    $found = false;
    foreach ($_SESSION['cart'] as $key => &$item) {
        if ($item['menu_id'] == $data['menu_id'] && $item['tenant_id'] == $data['tenant_id']) {
            if ($data['quantity'] <= 0) {
                unset($_SESSION['cart'][$key]);
            } else {
                $item['quantity'] = (int)$data['quantity'];
            }
            $found = true;
            break;
        }
    }
    unset($item);

    if (!$found) {
        sendResponse(false, null, 'Item not found in cart', 404);
    }

    $_SESSION['cart'] = array_values($_SESSION['cart']);
    sendResponse(true, $_SESSION['cart'], 'Cart berhasil diperbarui');
}

function removeFromCart($data) {
    if (!isset($data['menu_id'], $data['tenant_id'])) {
        sendResponse(false, null, 'Missing required fields', 400);
    }
    if (!isset($_SESSION['cart']) || empty($_SESSION['cart'])) {
        sendResponse(false, null, 'Cart is empty', 404);
    }

    $found = false;
    foreach ($_SESSION['cart'] as $key => $item) {
        if ($item['menu_id'] == $data['menu_id'] && $item['tenant_id'] == $data['tenant_id']) {
            unset($_SESSION['cart'][$key]);
            $found = true;
            break;
        }
    }

    if (!$found) {
        sendResponse(false, null, 'Item not found in cart', 404);
    }

    $_SESSION['cart'] = array_values($_SESSION['cart']);
    sendResponse(true, $_SESSION['cart'], 'Item berhasil dihapus dari keranjang');
}
