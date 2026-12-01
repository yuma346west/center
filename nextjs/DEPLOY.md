# さくらのVPS へのデプロイ手順

小説サイト（`nextjs/`）を Docker + Caddy で本番公開するための手順です。
エージェント側で用意済みのファイル:

- `Dockerfile` … 本番イメージ
- `docker-compose.prod.yml` … アプリ + Caddy（HTTPS）
- `Caddyfile` … リバースプロキシと証明書の自動取得
- `.env.example` … 環境変数のひな形
- `scripts/backup.sh` / `scripts/restore.sh` … データの退避と復元

あなたが行う作業はチャット側のタスク管理キャンバスにも同じ順序で並んでいます。完了したらチャットに報告してください。次の作業を指示します。

---

## 全体の流れ

1. さくらのVPS を契約し、初期セットアップする
2. ドメインを用意し、DNS の A レコードを VPS の IP に向ける
3. VPS に Docker を入れる
4. リポジトリを clone し、`.env` を用意する
5. `docker compose` で起動する
6. HTTPS と管理画面ログインを確認する
7. バックアップの cron を入れる

---

## 1. さくらのVPS

1. [さくらのVPS](https://vps.sakura.ad.jp/) でサーバーを契約する
2. OS は **Rocky Linux 9**（または Rocky Linux 8）で問題ありません。Ubuntu が選べない場合はそのままで進めてください
3. 契約後、**グローバル IP アドレス**を控える
4. コントロールパネルのパケットフィルター（またはファイアウォール）で次を許可する
   - TCP `22`（SSH）
   - TCP `80`（HTTP・証明書取得用）
   - TCP `443`（HTTPS）
   - UDP `443`（HTTP/3。不要なら省略可）

完了報告に含めてほしい情報:

- OS（例: Rocky Linux 9）
- グローバル IP
- SSH で入れること（`ssh root@IP` または作成したユーザー）

---

## 2. ドメインと DNS

1. ドメインを用意する（新規取得でも、既存のサブドメインでも可）
2. DNS で次の **A レコード**を追加する

| ホスト | 種別 | 値 |
| --- | --- | --- |
| `novel`（例）または `@` | A | VPS のグローバル IP |

例: `novel.example.com` → `203.0.113.10`

3. 反映を待つ（数分〜最大48時間。多くの場合は数分〜数十分）

確認例（自分の PC で）:

```bash
dig +short novel.example.com
```

VPS の IP が返れば OK です。

完了報告に含めてほしい情報:

- 使う完全なホスト名（例: `novel.example.com`）
- `dig` または同等の結果で IP が一致していること

---

## 3. VPS に Docker を入れる

### Rocky Linux の場合（推奨ルート）

VPS に SSH して実行:

```bash
sudo dnf -y update
sudo dnf -y install dnf-plugins-core git curl
sudo dnf config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo
sudo dnf -y install docker-ce docker-ce-cli containerd.io docker-compose-plugin
sudo systemctl enable --now docker
sudo usermod -aG docker "$USER"
```

firewalld を使っている場合は、コントロールパネルのパケットフィルターとは別に OS 側でも HTTP/HTTPS を開けます:

```bash
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https
sudo firewall-cmd --reload
```

SELinux は Rocky の既定（Enforcing）のままで問題ありません。

一度ログアウトして入り直したあと:

```bash
docker version
docker compose version
```

### Ubuntu の場合（選べたとき用）

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo \"$VERSION_CODENAME\") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin git
sudo usermod -aG docker "$USER"
```

---

## 4. アプリの配置と `.env`

```bash
# 例: /opt/novel に置く
sudo mkdir -p /opt/novel
sudo chown "$USER":"$USER" /opt/novel
cd /opt/novel
git clone https://github.com/yuma346west/center.git .
cd nextjs
cp .env.example .env
nano .env   # または vim
```

`.env` で必ず設定するもの:

| 変数 | 内容 |
| --- | --- |
| `DOMAIN` | DNS で向けたホスト名（例: `novel.example.com`） |
| `ADMIN_PASSWORD` | 管理画面のパスワード（長いランダムなもの） |
| `SESSION_SECRET` | 下のコマンドで生成した値 |
| `SITE_NAME` | 公開サイトの表示名 |

```bash
openssl rand -hex 32
```

`.env` は絶対に Git へコミットしないでください。

---

## 5. 起動

```bash
cd /opt/novel/nextjs
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f --tail=50
```

初回はイメージのビルドに数分かかります。Caddy が Let's Encrypt の証明書を取りにいくため、**この時点で DNS が正しく向いていること**が必要です。

---

## 6. 動作確認

1. ブラウザで `https://あなたのドメイン/` を開く（公開サイト）
2. `https://あなたのドメイン/admin` を開き、`ADMIN_PASSWORD` でログインできること
3. スマホのブラウザでも開き、「ホーム画面に追加」できること（PWA）

問題があるとき:

```bash
docker compose -f docker-compose.prod.yml logs app --tail=100
docker compose -f docker-compose.prod.yml logs caddy --tail=100
```

よくある原因:

- DNS がまだ古い IP を返している
- 80/443 がファイアウォールで閉じている
- `.env` の `DOMAIN` が実際のホスト名と違う
- `ADMIN_PASSWORD` や `SESSION_SECRET` が空

---

## 7. バックアップ

毎日 1 回バックアップする例（cron）:

```bash
mkdir -p /opt/novel/nextjs/backups
crontab -e
```

次の行を追加（毎日 3:15 JST = 18:15 UTC。サーバーが UTC の場合）:

```
15 18 * * * cd /opt/novel/nextjs && ./scripts/backup.sh >> /opt/novel/nextjs/backups/cron.log 2>&1
```

手動バックアップ / 復元:

```bash
./scripts/backup.sh
./scripts/restore.sh backups/db-YYYYMMDDThhmmssZ.json
```

バックアップファイルは VPS 以外（手元 PC やオブジェクトストレージ）にもコピーしておくとより安全です。

---

## 更新手順（コードを新しくしたとき）

```bash
cd /opt/novel
git pull
cd nextjs
docker compose -f docker-compose.prod.yml up -d --build
```

データは Docker ボリューム `novel-data` に残るので、通常は消えません。更新前に `./scripts/backup.sh` を一度走らせると安心です。

---

## セキュリティの最低ライン

- SSH は鍵認証にする（パスワードログインを無効化）
- `ADMIN_PASSWORD` は使い回さない
- `.env` の権限を絞る: `chmod 600 .env`
- 不要なポートを開けない（アプリの 3000 番は外部公開しない。Compose では expose のみ）
