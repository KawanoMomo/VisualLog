# VisualLog

組み込みソフトウェア（AUTOSAR/RTE）のシリアルログをリアルタイムにシーケンス図として可視化するツールです。ログファイルまたは UART ポートから行を受け取り、`mapping.yaml` に定義したパターンに従って SWC 間のメッセージを抽出、ブラウザ上で Raw ログとシーケンス図を並列表示します。フィルタリング・グループ化・プリセット保存にも対応しており、小規模な組み込み開発チームの日常デバッグ作業を効率化します。

---

## クイックスタート

```bash
# 1. 依存パッケージのインストール
pip install -r requirements.txt

# 2. サーバー起動
uvicorn server.main:app --port 8765

# 3. ブラウザで開く
# http://localhost:8765
```

---

## ログファイルの読み込み

1. 画面右上の **[Open]** ボタンをクリック
2. ダイアログで以下を設定する

   | 項目 | 説明 |
   |------|------|
   | **Log file** | ログファイルのパス（例: `logs/sample.log`） |
   | **Mapping** | マッピングファイルのパス（デフォルト: `mapping.yaml`） |
   | **Mode** | `Batch`（全行一括）または `Stream`（リアルタイム再生） |
   | **Speed** | Stream モード時の再生速度倍率（`1.0` = 等速） |

3. **[Connect]** をクリックするとシーケンス図が描画される

---

## マッピングファイルの書き方

プロジェクトルートの `mapping.yaml` でログパターンと SWC を対応付けます。

```yaml
# タイムスタンプの抽出パターン（正規表現、グループ1が時刻）
timestamp_pattern: "\\[(\\d{2}:\\d{2}\\.\\d{3})\\]"

# SWC コンポーネント定義
swc_components:
  - name: SWC_SensorMain
    color: "#4A90D9"
    group: Sensor Group
  - name: SWC_ControlMain
    color: "#E67E22"
    group: Control Group

# ログ行とシーケンスイベントのマッピング
mappings:
  - pattern: "sensor data sent to control"   # ログ行にマッチする正規表現
    from_swc: SWC_SensorMain
    to_swc:   SWC_ControlMain
    event:    Rte_Send_SensorData             # シーケンス図上のラベル
    group:    sensor                          # フィルタ用グループ名

# アノテーション（注記）の定義
annotations:
  - pattern: "ERROR: (.+)"
    target: auto
    type:   note
    label:  "$1"
    style:  error
```

### GitHub Copilot で mapping.yaml を自動生成する（MCP サーバー）

MCP サーバーを使うと、ソースコードをスキャンして `mapping.yaml` の雛形を Copilot に生成させることができます。

**VS Code への設定方法**

`.vscode/mcp.json`（または VS Code のユーザー設定）に以下を追加してください。

```json
{
  "mcpServers": {
    "visuallog": {
      "command": "python",
      "args": ["-m", "mcp.server"],
      "cwd": "<このリポジトリのルートの絶対パス>"
    }
  }
}
```

**利用できるツール**

| ツール名 | 説明 |
|----------|------|
| `scan_rte_calls` | C ソースファイルから `Rte_Send/Receive` 呼び出しと周辺ログを抽出 |
| `suggest_mappings` | ソースディレクトリをスキャンして `mapping.yaml` のドラフトを生成 |
| `validate_mapping` | `mapping.yaml` の書式・正規表現を検証してエラーを報告 |
| `list_swc_components` | ソースディレクトリから SWC 名を一覧取得 |

Copilot チャットでの使用例:

```
@visuallog suggest_mappings で src/ ディレクトリをスキャンして mapping.yaml を生成してください
```

---

## UART 接続

UART ポートからリアルタイムにログを受信する場合は、WebSocket URL のクエリパラメータで直接接続します（現バージョンでは UI の Open ダイアログはファイル専用です）。

```
ws://localhost:8765/ws?source=uart&port=COM3&baudrate=115200&mapping=mapping.yaml
```

| パラメータ | 説明 | デフォルト |
|-----------|------|-----------|
| `port` | シリアルポート名（例: `COM3`、`/dev/ttyUSB0`） | — |
| `baudrate` | ボーレート | `115200` |
| `mapping` | マッピングファイルのパス | `mapping.yaml` |

---

## フィルタ機能

画面左サイドバーの **Filters** パネルで以下の操作ができます。

| 機能 | 操作方法 |
|------|----------|
| **テキスト検索** | 検索ボックスにキーワードを入力 |
| **SWC 単位の表示切替** | SWC 名のチェックボックスで個別に ON/OFF |
| **グループ単位の表示切替** | グループ名のチェックボックスでまとめて ON/OFF |
| **プリセット保存** | 現在のフィルタ状態を名前をつけて保存 |
| **プリセット読込** | 保存済みプリセットを選択して即時適用 |
| **エクスポート** | 現在のプリセット一覧を JSON ファイルとしてダウンロード |
| **インポート** | JSON ファイルからプリセットを読み込み |

**Basic / Detail モード**（画面右上のトグル）

- **Basic**: アノテーション（注記）を非表示にしてシーケンス図をシンプルに表示
- **Detail**: アノテーションを含めてすべての情報を表示

---

## テストの実行

```bash
pytest tests/ -v
```

25 個のテストがすべてパスすることを確認しています。

---

## ディレクトリ構成

```
03_VisualLog/
├── mapping.yaml          # マッピング設定（プロジェクトルート）
├── requirements.txt
├── server/
│   ├── main.py           # FastAPI アプリ・WebSocket エンドポイント
│   ├── config_loader.py  # mapping.yaml ローダー
│   ├── parser.py         # ログパーサーエンジン
│   ├── models.py         # Pydantic データモデル
│   ├── ws_handler.py     # WebSocket メッセージ処理
│   └── drivers/
│       ├── file.py       # ファイルドライバ（Batch / Stream）
│       └── uart.py       # UART ドライバ（pyserial）
├── web/
│   ├── index.html
│   ├── js/
│   │   ├── app.js        # WebSocket クライアント
│   │   ├── log-view.js   # Raw ログパネル
│   │   ├── sequence.js   # SVG シーケンス図
│   │   └── filter.js     # フィルタパネル
│   └── css/
├── mcp/
│   ├── server.py         # MCP サーバー（JSON-RPC over stdio）
│   ├── tools.py          # MCP ツール実装
│   └── mcp.json          # VS Code 用 MCP 設定サンプル
└── tests/
```
