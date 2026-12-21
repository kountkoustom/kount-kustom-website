<?php
declare(strict_types=1);

// Kount Kustom website enquiry handler. Requires PHPMailer installed with Composer.
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');

function respond(string $message, bool $ok = false, int $status = 400): never {
    http_response_code($ok ? 200 : $status);
    $safe = htmlspecialchars($message, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    echo '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Enquiry | Kount Kustom</title><body style="font:16px Arial,sans-serif;background:#f3f7fc;color:#17365c;padding:40px"><main style="max-width:650px;margin:8vh auto;background:#fff;padding:30px;border-radius:14px"><h1>' . ($ok ? 'Thank you.' : 'Enquiry not sent') . '</h1><p>' . $safe . '</p><p><a href="elv-solutions.html">Return to ELV Solutions</a> · <a href="index.html">Kount Kustom Home</a></p></main></body></html>';
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond('Please submit the enquiry using the website form.', false, 405);
if (!empty($_POST['website'] ?? '')) respond('Your enquiry could not be processed.'); // honeypot
if (empty($_POST['consent'])) respond('Please confirm the contact consent checkbox before submitting.');

$configPath = __DIR__ . '/mail-config.php';
$autoload = __DIR__ . '/vendor/autoload.php';
if (!is_file($configPath) || !is_file($autoload)) {
    respond('The website enquiry email service has not been configured yet. Please contact Kount Kustom by phone or email, or try again later.', false, 503);
}
$config = require $configPath;
require $autoload;

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

$name = trim((string)($_POST['name'] ?? ''));
$mobile = trim((string)($_POST['mobile'] ?? ''));
$email = trim((string)($_POST['email'] ?? ''));
$company = trim((string)($_POST['company'] ?? ''));
$property = trim((string)($_POST['property_type'] ?? ''));
$system = trim((string)($_POST['system_required'] ?? $_POST['lead_type'] ?? ''));
$location = trim((string)($_POST['location'] ?? $_POST['city'] ?? ''));
$stage = trim((string)($_POST['project_stage'] ?? ''));
$requirement = trim((string)($_POST['requirement'] ?? ''));
$source = trim((string)($_POST['form_source'] ?? 'Website Contact Form'));

if ($name === '' || $mobile === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    respond('Please provide your name, a contact number and a valid email address.');
}
foreach ([$name,$mobile,$email,$company,$property,$system,$location,$stage,$source] as $value) {
    if (strlen($value) > 500) respond('One or more fields are too long. Please shorten the details and submit again.');
}

$maxFiles = 5;
$maxEach = 8 * 1024 * 1024;
$maxTotal = 15 * 1024 * 1024;
$allowed = [
    'pdf' => ['application/pdf'],
    'doc' => ['application/msword','application/octet-stream'],
    'docx' => ['application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/zip','application/octet-stream'],
    'xls' => ['application/vnd.ms-excel','application/octet-stream'],
    'xlsx' => ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/zip','application/octet-stream'],
    'csv' => ['text/plain','text/csv','application/vnd.ms-excel','application/octet-stream'],
    'jpg' => ['image/jpeg'], 'jpeg' => ['image/jpeg'], 'png' => ['image/png'], 'webp' => ['image/webp'],
    'dwg' => ['application/acad','application/octet-stream','image/vnd.dwg'],
    'dxf' => ['application/dxf','application/octet-stream','image/vnd.dxf','text/plain'],
];
$files = [];
$total = 0;
if (isset($_FILES['attachments']) && is_array($_FILES['attachments']['name'] ?? null)) {
    $count = count($_FILES['attachments']['name']);
    if ($count > $maxFiles) respond('Please attach no more than five files.');
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    for ($i=0; $i<$count; $i++) {
        $err = $_FILES['attachments']['error'][$i] ?? UPLOAD_ERR_NO_FILE;
        if ($err === UPLOAD_ERR_NO_FILE) continue;
        if ($err !== UPLOAD_ERR_OK) respond('One of the files could not be uploaded. Please check its size and try again.');
        $tmp = $_FILES['attachments']['tmp_name'][$i];
        $size = (int)$_FILES['attachments']['size'][$i];
        $original = basename((string)$_FILES['attachments']['name'][$i]);
        $ext = strtolower(pathinfo($original, PATHINFO_EXTENSION));
        if (!isset($allowed[$ext])) respond('A file type is not supported. Please use PDF, Word, Excel, CSV, JPG, PNG, WEBP, DWG or DXF.');
        if ($size <= 0 || $size > $maxEach) respond('Each attachment must be no larger than 8 MB.');
        $total += $size;
        if ($total > $maxTotal) respond('The combined attachment size must not exceed 20 MB.');
        $mime = $finfo->file($tmp) ?: 'application/octet-stream';
        if (!in_array($mime, $allowed[$ext], true) && !in_array('application/octet-stream', $allowed[$ext], true)) {
            respond('A file did not match its filename type. Please check the attachment and try again.');
        }
        $cleanName = preg_replace('/[^A-Za-z0-9._-]/', '_', $original) ?: ('attachment.' . $ext);
        $files[] = ['path'=>$tmp, 'name'=>$cleanName];
    }
}

try {
    $mail = new PHPMailer(true);
    $mail->isSMTP();
    $mail->Host = (string)$config['smtp_host'];
    $mail->SMTPAuth = true;
    $mail->Username = (string)$config['smtp_username'];
    $mail->Password = (string)$config['smtp_password'];
    $mail->Port = (int)$config['smtp_port'];
    $secure = strtolower((string)$config['smtp_secure']);
    $mail->SMTPSecure = $secure === 'tls' ? PHPMailer::ENCRYPTION_STARTTLS : PHPMailer::ENCRYPTION_SMTPS;
    $mail->CharSet = 'UTF-8';
    $mail->setFrom((string)$config['from_email'], (string)$config['from_name']);
    $mail->addAddress((string)$config['to_email'], (string)$config['to_name']);
    $mail->addReplyTo($email, $name);
    $mail->isHTML(false);
    $mail->Subject = 'Website Enquiry: ' . ($system !== '' ? $system : 'ELV / Preventive Security') . ' — ' . $name;
    $body = "New website enquiry received\n\n" .
        "Name: {$name}\nMobile: {$mobile}\nEmail: {$email}\nOrganisation / Property: {$company}\nProperty type: {$property}\nSystem required: {$system}\nLocation: {$location}\nProject stage: {$stage}\nForm source: {$source}\n\nRequirement / Questions:\n{$requirement}\n\nAttachments: " . count($files) . "\n";
    $mail->Body = $body;
    foreach ($files as $file) $mail->addAttachment($file['path'], $file['name']);
    $mail->send();
    respond('Your enquiry has been emailed to Kount Kustom. Our team can reply to the email address you provided.', true);
} catch (Throwable $e) {
    error_log('Kount Kustom website enquiry mail error: ' . $e->getMessage());
    respond('We could not send your enquiry at this moment. Please try again later or contact Kount Kustom directly.', false, 500);
}
