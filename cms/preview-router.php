<?php
$root = realpath(getenv('TERUS_WP_PREVIEW_ROOT'));
$path = rawurldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/');
$target = realpath($root . $path);
if ($target && ($target === $root || str_starts_with($target, $root . DIRECTORY_SEPARATOR))) {
    return false;
}
require $root . '/index.php';
