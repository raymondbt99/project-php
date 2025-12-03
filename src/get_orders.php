<?php
include 'connection.php';

$sql = "SELECT id, customer_name, table_number, payment_method, notes, items, total, status, created_at FROM orders ORDER BY created_at DESC";
$res = $conn->query($sql);

$out = [];
while ($r = $res->fetch_assoc()) {
    // decode items JSON jadi objek agar response konsisten
    $r['items'] = json_decode($r['items'], true);
    $out[] = $r;
}
echo json_encode($out);
