# VisualLog — AUTOSAR UARTログ シーケンス図可視化ツール 設計書

## 概要

AUTOSAR環境の組み込み開発において、UARTログからSWC間のRTEイベントのやり取りをリアルタイムでシーケンス図として可視化する解析支援Webアプリケーション。

### 解決する課題

- UARTログは自由形式テキストで、SWC間通信の流れを目視で追うのが困難
- 既存ログにはRTE API名等の識別子が含まれておらず、ソースコードとの突き合わせが必要
- コンポーネント数が約100と多く、全ログをシーケンス図にすると情報過多になる

### 想定ユーザー

チーム数人の組み込み開発者。

## アーキテクチャ

### 技術スタック

- **バックエンド:** Python + FastAPI + WebSocket
- **フロントエンド:** Vanilla JS + SVG（ビルドツール不要）
- **MCPサーバー:** Python（マッピング定義の生成・検証支援）
- **AI連携:** GitHub Copilot（Opus 4.6、エージェントモード）+ MCP

### 全体構成

```
┌─────────────────────────────────────────────────────────┐
│                    Browser (SPA)                         │
│  ┌──────────┐  ┌──────────────┐  ┌───────────────────┐  │
│  │ Log View │  │ Sequence     │  │ Filter / Preset   │  │
│  │          │  │ Diagram(SVG) │  │ Panel             │  │
│  └──────────┘  └──────────────┘  └───────────────────┘  │
│          ▲ WebSocket ▲                                   │
└──────────┼───────────┼───────────────────────────────────┘
           │           │
┌──────────┼───────────┼───────────────────────────────────┐
│     FastAPI Server   │                                    │
│  ┌───────────────────────┐  ┌──────────────────────────┐ │
│  │   Log Parser          │  │   Mapping Config         │ │
│  │   (Mapping Engine)    │  │   (YAML)                 │ │
│  └────────┬──────────────┘  └────────▲─────────────────┘ │
│           │                          │ 生成/検証          │
│  ┌────────┴──────────────┐  ┌────────┴─────────────────┐ │
│  │   Input Driver        │  │   MCP Server             │ │
│  │  ┌───────┐ ┌───────┐  │  │  scan_rte_calls          │ │
│  │  │ UART  │ │ File  │  │  │  suggest_mappings        │ │
│  │  └───────┘ └───────┘  │  │  validate_mapping        │ │
│  └────────────────────────┘  │  list_swc_components     │ │
│                              └──────────────────────────┘ │
└───────────────────────────────────────────────────────────┘
                                       ▲
                                       │ MCP Protocol
                                       ▼
                              ┌──────────────────┐
                              │ GitHub Copilot   │
                              │ (Opus 4.6)       │
                              └──────────────────┘
```

### データフロー

1. Input DriverがUARTまたはテキストファイルからログ行を取得
2. Log Parserがマッピング定義（YAML）に基づきログ行を解析し、シーケンスイベントに変換
3. WebSocket経由でブラウザにリアルタイム配信（生ログ行 + シーケンスイベント）
4. ブラウザ側でSVG描画 + フィルタリング適用（フィルタリングはクライアント側で実行。サーバーは全イベントを配信し、ブラウザが表示/非表示を制御する）

## コンポーネント詳細

### Input Driver

抽象基底クラスに対して、UARTとFileの2種類のドライバを実装する。

```
InputDriver (抽象基底クラス)
  ├── UartDriver      — pyserialでシリアルポート接続
  ├── FileDriver      — テキストファイル読み込み
  │     mode: "batch"     → 一括読み込み
  │     mode: "stream"    → タイムスタンプ差分に基づく遅延再生
  └── (将来拡張: TCP, SSH等)
```

- 共通インターフェース: `async for line in driver.read_lines()`
- FileDriverのストリーミングモードはログのタイムスタンプ差分を使って実機タイミングを再現

### Log Parser（マッピングエンジン）

- マッピング定義YAMLを読み込み、Python正規表現でログ行をマッチング
- マッチした行をシーケンスイベント（from, to, event, timestamp, log_line_no）に変換
- annotations定義にマッチした行は詳細表示用のメタデータ（state_change, note）を付与

### マッピング定義ファイル（YAML）

```yaml
# タイムスタンプ抽出パターン（全ログ行に共通で適用）
timestamp_pattern: "\\[(\\d{2}:\\d{2}\\.\\d{3})\\]"

swc_components:
  - name: SWC_Sensor
    color: "#4A90D9"
    group: Sensor Group
  - name: SWC_Control
    color: "#E67E22"
    group: Control Group

mappings:
  - pattern: "sensor data sent to control"
    from: SWC_Sensor
    to: SWC_Control
    event: Rte_Send_SensorData
    group: sensor

  - pattern: "control command received"
    from: SWC_Control
    to: SWC_Actuator
    event: Rte_Send_ControlCmd
    group: control

annotations:
  - pattern: "SWC_Sensor entering (.+) state"
    target: SWC_Sensor
    type: state_change
    label: "$1"

  - pattern: "ERROR: (.+)"
    target: auto
    type: note
    label: "$1"
    style: error
```

- `pattern`: Python正規表現。キャプチャグループで動的ラベル生成可能
- `group`: イベント種別フィルタ用
- `annotations`: 詳細表示モードでのみ描画（state_change, note）

### WebSocketプロトコル

```json
// サーバー → ブラウザ: シーケンスイベント
{"type": "seq_event", "from": "SWC_Sensor", "to": "SWC_Control",
 "event": "Rte_Send_SensorData", "timestamp": "00:01.234",
 "log_line": 2, "group": "sensor"}

// サーバー → ブラウザ: 生ログ行
{"type": "log_line", "line_no": 2, "timestamp": "00:01.234",
 "text": "sensor data sent to control", "matched": true}

// サーバー → ブラウザ: 詳細表示用アノテーション
{"type": "annotation", "target": "SWC_Sensor",
 "ann_type": "state_change", "label": "Running",
 "timestamp": "00:01.500", "log_line": 5}

// ブラウザ → サーバー: フィルタ変更
{"type": "filter_update",
 "swc_visible": ["SWC_Sensor", "SWC_Control"],
 "groups_visible": ["sensor", "control"]}
```

## UI設計

### レイアウト

3カラム構成: フィルタサイドバー（左）| ログパネル（中央）| シーケンス図（右）

- **ヘッダー:** ソース表示、Basic/Detail切替、Batch/Stream切替、接続状態
- **フィルタサイドバー:** SWCとイベントグループの管理
- **ログパネル:** 生ログ表示、マッチ行のハイライトとタグ表示
- **シーケンス図:** SVGでSWCライフライン、色分け矢印、タイムスタンプ表示

### 表示モード

- **Basic:** SWC間の矢印（from → to + イベント名）のみ
- **Detail:** Basicに加えて、状態変化ボックスとノート（注釈）を描画

### フィルタ機能

約100のSWCと多数のイベントに対応するため、以下の機能を提供:

- **検索:** インクリメンタルサーチでSWC/イベントを絞り込み
- **グループ折りたたみ:** SWCをグループ単位でまとめて表示/非表示
- **グループ一括操作:** all / none でグループ内を一括切替
- **プリセット:** フィルタ設定を名前付きで保存し、1クリックで切替
- **Export/Import:** フィルタ設定をJSONファイルとしてexport/import
- **件数表示:** 各SWCの横にマッチしたイベント件数を表示
- **ステータスバー:** 「12/98 SWCs shown」で現在の選択状況を常時表示

### 双方向リンク

- ログ行クリック → 対応するシーケンス図のメッセージをハイライト＋スクロール
- シーケンス図のメッセージクリック → 対応するログ行をハイライト＋スクロール
- マッチしたログ行にはイベント名タグ（例: `→ SensorData`）を表示

## MCPサーバー

マッピング定義YAMLの作成を支援するMCPサーバーを同梱する。GitHub Copilot（Opus 4.6、エージェントモード）から利用する。

### MCPツール

```
scan_rte_calls(file_path: str) → list[RteCallInfo]
  ソースファイルからRte_Send/Receive呼び出しを抽出し、
  近傍のログ出力（printf等）とセットで返す。

suggest_mappings(source_dir: str) → str (YAML)
  ディレクトリ内を走査し、マッピング候補をYAML形式で提案する。

validate_mapping(mapping_path: str, source_dir: str) → list[Issue]
  マッピング定義のフォーマット検証 +
  ソース上に対応するRTE呼び出しが存在するかチェックする。

list_swc_components(source_dir: str) → list[SwcInfo]
  ソースからSWC一覧を抽出し、グループ分けを提案する。
```

### ワークフロー

1. 開発者がCopilotチャットで「このプロジェクトのマッピング定義を作って」と依頼
2. Copilot（Opus 4.6）が `scan_rte_calls` → `suggest_mappings` とツールを連鎖的に呼び出し
3. 生成されたYAMLをレビューして調整
4. `validate_mapping` で整合性チェック

### 配置

リポジトリ内 `mcp/` ディレクトリに配置。VisualLog本体とマッピングYAMLスキーマを共有する。

## テスト戦略

- **バックエンド（pytest）:** マッピングエンジンのパターンマッチ、Input Driverの動作、WebSocketメッセージ形式
- **フロントエンド:** サンプルログ + マッピング定義を同梱し、手動確認がメイン
- **テスト用サンプルデータ:** `tests/fixtures/` にサンプルログとマッピングYAMLを配置
- **FileDriverによるテスト:** 実機がない環境ではFileDriverでUART入力を代替。一括モードとストリーミングモードの両方をサポート

## ディレクトリ構成（想定）

```
visuallog/
├── server/
│   ├── main.py              # FastAPIエントリポイント
│   ├── drivers/
│   │   ├── base.py          # InputDriver基底クラス
│   │   ├── uart.py          # UartDriver
│   │   └── file.py          # FileDriver
│   ├── parser/
│   │   ├── engine.py        # マッピングエンジン
│   │   └── models.py        # データモデル
│   └── ws/
│       └── handler.py       # WebSocketハンドラ
├── web/
│   ├── index.html
│   ├── css/
│   │   └── style.css
│   └── js/
│       ├── app.js           # メインアプリ
│       ├── sequence.js      # シーケンス図SVG描画
│       ├── log-view.js      # ログパネル
│       └── filter.js        # フィルタパネル
├── mcp/
│   ├── server.py            # MCPサーバーエントリポイント
│   ├── tools/
│   │   ├── scan_rte.py      # scan_rte_calls
│   │   ├── suggest.py       # suggest_mappings
│   │   ├── validate.py      # validate_mapping
│   │   └── list_swc.py      # list_swc_components
│   └── mcp.json             # MCP設定ファイル
├── tests/
│   ├── fixtures/
│   │   ├── sample.log       # テスト用ログ
│   │   └── sample_mapping.yaml
│   └── test_parser.py
├── mapping.yaml              # マッピング定義（ユーザー作成）
├── requirements.txt
└── README.md
```
