<?php
define('WP_INSTALLING', true);
$root = getenv('TERUS_WP_PREVIEW_ROOT');
$url = getenv('TERUS_WP_PREVIEW_URL');
$_SERVER['HTTP_HOST'] = parse_url($url, PHP_URL_HOST) . ':' . parse_url($url, PHP_URL_PORT);
$_SERVER['REQUEST_URI'] = '/';
require_once $root . '/wp-load.php';
require_once ABSPATH . 'wp-admin/includes/upgrade.php';
add_filter('pre_wp_mail', '__return_true');

if (!is_blog_installed()) {
    wp_install('TERUS TECH', 'admin', 'cms@terus.test', false, '', 'TerusContent!26', 'en_US');
}
wp_set_current_user(1);
update_option('blog_public', '0');
if (!get_option('terus_imported_demo')) {
    $result = terus_content_seed();
    if (is_wp_error($result)) {
        throw new RuntimeException($result->get_error_message());
    }
    update_option('terus_imported_demo', '1');
}
echo "WordPress ready at " . $url . "/wp-admin/\n";
