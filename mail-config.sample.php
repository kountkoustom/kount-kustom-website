<?php
// Copy this file to mail-config.php and enter the SMTP details from your hosting/email provider.
// Never publish SMTP passwords in JavaScript or share this file publicly.
return [
    'smtp_host' => 'smtp.hostinger.com', // Confirm the exact server in Hostinger Email settings.
    'smtp_port' => 465,
    'smtp_secure' => 'ssl',              // Use 'tls' with port 587 if specified by your provider.
    'smtp_username' => 'sunneetjain@kountkustom.com',
    'smtp_password' => 'PUT_MAILBOX_PASSWORD_HERE',
    'from_email' => 'sunneetjain@kountkustom.com',
    'from_name' => 'Kount Kustom Website',
    'to_email' => 'sunneetjain@kountkustom.com',
    'to_name' => 'Kount Kustom Enquiries',
];
