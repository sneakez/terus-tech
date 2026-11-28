<?php
define('DB_NAME', 'wordpress');
define('DB_USER', 'wordpress');
define('DB_PASSWORD', '');
define('DB_HOST', 'localhost');
define('DB_CHARSET', 'utf8mb4');
define('DB_COLLATE', '');
define('DB_PATH', getenv('TERUS_WP_PREVIEW_DB'));
define('WP_HOME', getenv('TERUS_WP_PREVIEW_URL'));
define('WP_SITEURL', WP_HOME);
define('DISABLE_WP_CRON', true);
define('WP_HTTP_BLOCK_EXTERNAL', true);
define('DISALLOW_FILE_EDIT', true);
define('TERUS_PREVIEW_LOCAL', true);
$table_prefix = 'wp_';

if (!defined('ABSPATH')) {
    define('ABSPATH', getenv('TERUS_WP_PREVIEW_ROOT') . '/');
}
require_once ABSPATH . 'wp-settings.php';
