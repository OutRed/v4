<?php
// OutRed MCP server. Read only: it searches the public game list and nothing else.
// Speaks MCP 2026-07-28 and the older versions that start with "initialize".
declare(strict_types=1);
const MODERN = '2026-07-28';
const LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26'];
const INFO = ['name' => 'org.outred/games', 'title' => 'OutRed Games', 'version' => '1.0.0'];
const HELP = 'Search OutRed, a free browser game site. Use search_games first, then get_game with a slug. Share the url so people can play.';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex');

function send(int $status, $body = null): void {
    http_response_code($status);
    if ($body !== null) echo json_encode($body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
function fail(int $status, $id, int $code, string $message, ?array $data = null): void {
    $error = ['code' => $code, 'message' => $message];
    if ($data !== null) $error['data'] = $data;
    send($status, ['jsonrpc' => '2.0', 'id' => $id, 'error' => $error]);
}

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && !in_array($origin, ['https://outred.org', 'https://www.outred.org'], true)) fail(403, null, -32600, 'Origin not allowed');
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { header('Allow: POST'); fail(405, null, -32600, 'Send JSON-RPC messages with POST'); }
$raw = file_get_contents('php://input', false, null, 0, 65537);
if ($raw === false || strlen($raw) > 65536) fail(413, null, -32600, 'Request is too large');
$msg = json_decode($raw, true, 32);
if ($msg === null) fail(400, null, -32700, 'Invalid JSON');
if (!is_array($msg) || ($msg['jsonrpc'] ?? '') !== '2.0' || !is_string($msg['method'] ?? null)) fail(400, null, -32600, 'Expected one JSON-RPC 2.0 message');
if (!array_key_exists('id', $msg)) send(202);
$id = $msg['id'];
if (!is_string($id) && !is_int($id)) fail(400, null, -32600, 'Invalid id');
$method = $msg['method'];
$params = is_array($msg['params'] ?? null) ? $msg['params'] : [];

// Version checks
$meta = is_array($params['_meta'] ?? null) ? $params['_meta'] : [];
$wanted = $meta['io.modelcontextprotocol/protocolVersion'] ?? null;
$header = $_SERVER['HTTP_MCP_PROTOCOL_VERSION'] ?? null;
$modern = $wanted !== null || $method === 'server/discover' || $header === MODERN;
if ($modern) {
    if (!is_string($wanted)) fail(400, $id, -32602, 'Missing _meta io.modelcontextprotocol/protocolVersion');
    if ($header !== $wanted) fail(400, $id, -32020, 'Header mismatch: MCP-Protocol-Version must match the request body');
    if ($wanted !== MODERN) fail(400, $id, -32022, 'Unsupported protocol version', ['supported' => [MODERN], 'requested' => $wanted]);
    if (($_SERVER['HTTP_MCP_METHOD'] ?? null) !== $method) fail(400, $id, -32020, 'Header mismatch: Mcp-Method must match the request body');
    if ($method === 'tools/call') {
        $name = $_SERVER['HTTP_MCP_NAME'] ?? null;
        if (is_string($name) && preg_match('/^=\?base64\?(.*)\?=$/', $name, $m)) $name = base64_decode($m[1], true);
        if ($name !== ($params['name'] ?? null)) fail(400, $id, -32020, 'Header mismatch: Mcp-Name must match the request body');
    }
} elseif ($method !== 'initialize' && $header !== null && !in_array($header, LEGACY, true)) {
    fail(400, $id, -32022, 'Unsupported protocol version', ['supported' => array_merge([MODERN], LEGACY), 'requested' => $header]);
}
function reply($id, array $result, bool $modern, bool $cache = false): void {
    if ($modern) {
        $result = ['resultType' => 'complete'] + $result;
        $result['_meta'] = ['io.modelcontextprotocol/serverInfo' => INFO];
        if ($cache) $result += ['ttlMs' => 3600000, 'cacheScope' => 'public'];
    }
    send(200, ['jsonrpc' => '2.0', 'id' => $id, 'result' => $result]);
}

$read = ['readOnlyHint' => true, 'destructiveHint' => false, 'idempotentHint' => true, 'openWorldHint' => false];
$tools = [
    ['name' => 'search_games', 'title' => 'Search games', 'description' => 'Search the free browser games on OutRed by name or topic, and optionally by category.',
        'inputSchema' => ['type' => 'object', 'properties' => [
            'query' => ['type' => 'string', 'description' => 'Words to look for, such as "racing" or "retro bowl". Leave empty to list a category.'],
            'category' => ['type' => 'string', 'description' => 'Category id from list_categories'],
            'limit' => ['type' => 'integer', 'minimum' => 1, 'maximum' => 50, 'description' => 'How many results to return. Default 10.']]], 'annotations' => $read],
    ['name' => 'get_game', 'title' => 'Get game details', 'description' => 'Get the description, controls, tip and link for one OutRed game.',
        'inputSchema' => ['type' => 'object', 'properties' => ['slug' => ['type' => 'string', 'description' => 'Game slug from search_games, for example "retro-bowl"']], 'required' => ['slug']], 'annotations' => $read],
    ['name' => 'list_categories', 'title' => 'List categories', 'description' => 'List the game categories on OutRed with how many games each one has.',
        'inputSchema' => ['type' => 'object', 'properties' => new stdClass()], 'annotations' => $read],
];
function words($s): string { return trim(preg_replace('/[^a-z0-9]+/', ' ', strtolower((string) $s))); }

switch ($method) {
    case 'initialize':
        $v = $params['protocolVersion'] ?? '';
        reply($id, ['protocolVersion' => in_array($v, LEGACY, true) ? $v : LEGACY[0], 'capabilities' => ['tools' => new stdClass()], 'serverInfo' => INFO, 'instructions' => HELP], false);
    case 'server/discover':
        reply($id, ['supportedVersions' => [MODERN], 'capabilities' => ['tools' => new stdClass()], 'instructions' => HELP], true, true);
    case 'ping':
        if (!$modern) send(200, ['jsonrpc' => '2.0', 'id' => $id, 'result' => new stdClass()]);
        break;
    case 'tools/list':
        reply($id, ['tools' => $tools], $modern, true);
    case 'tools/call':
        $tool = $params['name'] ?? '';
        $a = is_array($params['arguments'] ?? null) ? $params['arguments'] : [];
        if (!in_array($tool, array_column($tools, 'name'), true)) fail($modern ? 400 : 200, $id, -32602, 'Unknown tool');
        $data = json_decode((string) @file_get_contents(__DIR__ . '/assets/json/agent-games.json'), true);
        if (!is_array($data)) fail(500, $id, -32603, 'The game list is not available right now');
        $error = null; $out = [];
        if ($tool === 'list_categories') $out = ['categories' => $data['categories']];
        if ($tool === 'get_game') {
            $slug = is_string($a['slug'] ?? null) ? strtolower($a['slug']) : '';
            foreach ($data['games'] as $g) if ($g['slug'] === $slug) $out = $g;
            if (!$out) $error = 'No game has that slug. Use search_games to find it.';
        }
        if ($tool === 'search_games') {
            foreach (['query', 'category'] as $k) if (isset($a[$k]) && !is_string($a[$k])) $error = "$k must be text";
            if (!$error) {
                $w = array_filter(explode(' ', words(substr($a['query'] ?? '', 0, 200))), 'strlen');
                $cat = $a['category'] ?? ''; $first = []; $rest = [];
                foreach ($data['games'] as $g) {
                    if ($cat !== '' && !in_array($cat, $g['categories'], true)) continue;
                    $t = words($g['title']); $all = $t . ' ' . words(implode(' ', $g['categories']) . ' ' . $g['about']); $ok = true; $top = count($w) > 0;
                    foreach ($w as $x) { if (strpos($all, $x) === false) { $ok = false; break; } if (strpos($t, $x) === false) $top = false; }
                    if (!$ok) continue;
                    $b = ['slug' => $g['slug'], 'title' => $g['title'], 'url' => $g['url'], 'categories' => $g['categories'], 'about' => $g['about']];
                    if ($top) $first[] = $b; else $rest[] = $b;
                }
                $hits = array_merge($first, $rest); $limit = is_numeric($a['limit'] ?? null) ? (int) $a['limit'] : 10;
                $out = ['total' => count($hits), 'games' => array_slice($hits, 0, max(1, min(50, $limit)))];
            }
        }
        $result = ['content' => [['type' => 'text', 'text' => $error ?? json_encode($out, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)]], 'isError' => $error !== null];
        if ($error === null) $result['structuredContent'] = $out;
        reply($id, $result, $modern);
}
fail($modern ? 404 : 200, $id, -32601, 'Method not found');
