<?php
/**
 * Plugin Name: TERUS Content
 * Description: Quản lý bài TechExplore và thiết lập SEO của cửa hàng TERUS TECH.
 */
defined('ABSPATH') || exit;

if (defined('TERUS_PREVIEW_LOCAL') && TERUS_PREVIEW_LOCAL) {
    add_filter('pre_http_request', static function () {
        return new WP_Error('terus_preview_http', 'Kết nối HTTP từ máy chủ WordPress đã tạm dừng trên bản xem trước.');
    });
}

function terus_content_sections() {
    return array(
        'techexplore' => 'TechExplore',
        'buysmart' => 'BuySmart',
        'usetech' => 'UseTech',
        'techvideo' => 'TechVideo',
    );
}

function terus_content_register() {
    register_post_type('terus_seo', array(
        'labels' => array('name' => 'SEO cửa hàng', 'singular_name' => 'Thiết lập SEO', 'add_new_item' => 'Thêm thiết lập SEO'),
        'public' => false, 'show_ui' => true, 'show_in_rest' => false,
        'menu_icon' => 'dashicons-search', 'supports' => array('title', 'thumbnail'),
    ));
}
add_action('init', 'terus_content_register');

function terus_content_path($value) {
    $value = trim((string) $value);
    return $value === '/' || preg_match('~^/[a-z0-9-]+(?:/[a-z0-9-]+)*$~D', $value) ? $value : '';
}

function terus_content_fields($post_type) {
    $fields = array(
        'title' => array('Tiêu đề SEO', 'text'),
        'description' => array('Mô tả SEO', 'textarea'),
        'canonical' => array('Đường dẫn canonical', 'text'),
        'noindex' => array('Ẩn trang khỏi kết quả tìm kiếm', 'checkbox'),
    );
    if ($post_type === 'terus_seo') {
        $fields = array('path' => array('Đường dẫn cửa hàng, ví dụ /product/mecha-neo', 'text')) + $fields;
    }
    return $fields;
}

function terus_content_box($post) {
    wp_nonce_field('terus_content_save', 'terus_content_nonce');
    foreach (terus_content_fields($post->post_type) as $key => list($label, $kind)) {
        $value = get_post_meta($post->ID, '_terus_' . $key, true);
        $field = 'terus_' . $key;
        echo '<p><label for="' . esc_attr($field) . '">';
        if ($kind === 'checkbox') {
            echo '<input name="' . esc_attr($field) . '" id="' . esc_attr($field) . '" type="checkbox" value="1"' . checked($value, '1', false) . '> ';
        }
        echo esc_html($label) . '</label>';
        if ($kind === 'textarea') {
            echo '<textarea class="widefat" maxlength="300" rows="3" name="' . esc_attr($field) . '" id="' . esc_attr($field) . '">' . esc_textarea($value) . '</textarea>';
        } elseif ($kind === 'text') {
            echo '<input class="widefat" maxlength="200" type="text" name="' . esc_attr($field) . '" id="' . esc_attr($field) . '" value="' . esc_attr($value) . '">';
        }
        echo '</p>';
    }
    echo '<p>Ảnh đại diện được dùng khi chia sẻ trang.</p>';
}

add_action('add_meta_boxes', function () {
    add_meta_box('terus_content_seo', 'SEO TERUS', 'terus_content_box', array('post', 'terus_seo'), 'normal');
});

function terus_content_save($post_id, $post) {
    $nonce = isset($_POST['terus_content_nonce']) ? sanitize_text_field(wp_unslash($_POST['terus_content_nonce'])) : '';
    if (!wp_verify_nonce($nonce, 'terus_content_save') || wp_is_post_revision($post_id) || wp_is_post_autosave($post_id) || !current_user_can('edit_post', $post_id)) {
        return;
    }
    foreach (terus_content_fields($post->post_type) as $key => list($label, $kind)) {
        $value = isset($_POST['terus_' . $key]) && is_string($_POST['terus_' . $key]) ? wp_unslash($_POST['terus_' . $key]) : '';
        if ($key === 'path' || $key === 'canonical') {
            $value = terus_content_path($value);
        } elseif ($kind === 'checkbox') {
            $value = $value === '1' ? '1' : '';
        } else {
            $value = wp_html_excerpt(sanitize_text_field($value), $kind === 'textarea' ? 300 : 200);
        }
        if ($value === '') {
            delete_post_meta($post_id, '_terus_' . $key);
        } else {
            update_post_meta($post_id, '_terus_' . $key, $value);
        }
    }
}
add_action('save_post_post', 'terus_content_save', 10, 2);
add_action('save_post_terus_seo', 'terus_content_save', 10, 2);

function terus_content_seo($post) {
    $seo = array();
    foreach (array('title', 'description', 'canonical', 'noindex') as $key) {
        $value = get_post_meta($post->ID, '_terus_' . $key, true);
        if ($value !== '') {
            $seo[$key] = $key === 'noindex' ? $value === '1' : $value;
        }
    }
    $image = get_the_post_thumbnail_url($post, 'large');
    if ($image) {
        $seo['image'] = esc_url_raw($image);
    }
    return (object) $seo;
}

function terus_content_article($post) {
    if (!$post || $post->post_status !== 'publish' || $post->post_password !== '') {
        return null;
    }
    $sections = terus_content_sections();
    foreach (get_the_category($post->ID) as $category) {
        if (!isset($sections[$category->slug])) {
            continue;
        }
        $excerpt = $post->post_excerpt ?: wp_trim_words(wp_strip_all_tags(strip_shortcodes($post->post_content)), 38, '…');
        return array(
            'id' => $post->post_name, 'title' => html_entity_decode(wp_strip_all_tags(get_the_title($post)), ENT_QUOTES, 'UTF-8'),
            'section' => $category->slug, 'category' => get_post_meta($post->ID, '_terus_original_category', true) ?: $sections[$category->slug],
            'image' => get_the_post_thumbnail_url($post, 'large') ?: get_post_meta($post->ID, '_terus_cover', true),
            'author' => get_post_meta($post->ID, '_terus_author', true) ?: get_the_author_meta('display_name', $post->post_author),
            'date' => get_post_meta($post->ID, '_terus_display_date', true) ?: get_the_date('d/m/Y', $post),
            'updated' => get_post_modified_time('c', true, $post),
            'excerpt' => html_entity_decode(wp_strip_all_tags($excerpt), ENT_QUOTES, 'UTF-8'), 'seo' => terus_content_seo($post),
        );
    }
    return null;
}

function terus_content_manifest() {
    $posts = get_posts(array('post_type' => 'post', 'post_status' => 'publish', 'posts_per_page' => -1, 'has_password' => false,
        'category_name' => implode(',', array_keys(terus_content_sections()))));
    $articles = array();
    foreach ($posts as $post) {
        $article = terus_content_article($post);
        if ($article) {
            $articles[] = $article;
        }
    }
    $seo = array();
    foreach (get_posts(array('post_type' => 'terus_seo', 'post_status' => 'publish', 'posts_per_page' => -1, 'has_password' => false)) as $page) {
        $path = terus_content_path(get_post_meta($page->ID, '_terus_path', true));
        if ($path && !isset($seo[$path])) {
            $seo[$path] = terus_content_seo($page);
        }
    }
    return rest_ensure_response(array('articles' => $articles, 'seo' => (object) $seo));
}

function terus_content_body($request) {
    $post = get_page_by_path($request['slug'], OBJECT, 'post');
    if (!terus_content_article($post)) {
        return new WP_Error('terus_missing_article', 'Không tìm thấy bài viết.', array('status' => 404));
    }
    $previous = $GLOBALS['post'] ?? null;
    $GLOBALS['post'] = $post;
    setup_postdata($post);
    $html = wp_kses_post(apply_filters('the_content', $post->post_content));
    wp_reset_postdata();
    $GLOBALS['post'] = $previous;
    return rest_ensure_response(array('html' => $html));
}

add_action('rest_api_init', function () {
    register_rest_route('terus/v1', '/content', array(
        'methods' => WP_REST_Server::READABLE, 'callback' => 'terus_content_manifest', 'permission_callback' => '__return_true',
    ));
    register_rest_route('terus/v1', '/articles/(?P<slug>[a-z0-9-]+)', array(
        'methods' => WP_REST_Server::READABLE, 'callback' => 'terus_content_body', 'permission_callback' => '__return_true',
    ));
});

function terus_content_seed() {
    $source = json_decode(file_get_contents(__DIR__ . '/terus-editorial.json'), true);
    if (!is_array($source)) {
        return new WP_Error('terus_seed_missing', 'Chưa đọc được dữ liệu bài mẫu.');
    }
    $terms = array();
    foreach (terus_content_sections() as $slug => $name) {
        $term = term_exists($slug, 'category') ?: wp_insert_term($name, 'category', array('slug' => $slug));
        if (is_wp_error($term)) {
            return $term;
        }
        $terms[$slug] = (int) $term['term_id'];
    }
    $count = 0;
    $base_time = current_time('timestamp');
    foreach ($source as $offset => $story) {
        if (get_page_by_path($story['id'], OBJECT, 'post')) {
            continue;
        }
        $id = wp_insert_post(array(
            'post_type' => 'post', 'post_status' => 'publish', 'post_name' => $story['id'], 'post_title' => $story['title'],
            'post_excerpt' => $story['excerpt'] ?? '', 'post_content' => $story['html'],
            'post_category' => array($terms[$story['section']]), 'post_date' => date('Y-m-d H:i:s', $base_time - ($offset + 1) * HOUR_IN_SECONDS),
            'meta_input' => array('_terus_cover' => $story['image'], '_terus_author' => $story['author'],
                '_terus_display_date' => $story['date'], '_terus_original_category' => $story['category']),
        ), true);
        if (is_wp_error($id)) {
            return $id;
        }
        ++$count;
    }
    return $count;
}

add_action('admin_menu', function () {
    add_management_page('Bài mẫu TERUS', 'Bài mẫu TERUS', 'manage_options', 'terus-import', function () {
        echo '<div class="wrap"><h1>Bài mẫu TERUS</h1>';
        if (isset($_GET['imported'])) {
            echo '<div class="notice notice-success"><p>Đã nhập ' . esc_html(absint($_GET['imported'])) . ' bài.</p></div>';
        }
        echo '<p>Đưa các bài TechExplore có sẵn vào WordPress. Các bài cùng đường dẫn được giữ lại.</p>';
        echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '"><input type="hidden" name="action" value="terus_content_seed">';
        wp_nonce_field('terus_content_seed');
        submit_button('Nhập bài mẫu');
        echo '</form></div>';
    });
});
add_action('admin_post_terus_content_seed', function () {
    if (!current_user_can('manage_options')) {
        wp_die('Bạn chưa có quyền nhập bài mẫu.', '', array('response' => 403));
    }
    check_admin_referer('terus_content_seed');
    $count = terus_content_seed();
    if (is_wp_error($count)) {
        wp_die(esc_html($count->get_error_message()));
    }
    wp_safe_redirect(admin_url('tools.php?page=terus-import&imported=' . $count));
    exit;
});
