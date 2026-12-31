# Smart Lotus Mobile (Android / CH Play)

Thư mục `mobile/` chứa phiên bản ứng dụng di động độc lập của **Smart Lotus | Toán học nở hoa**, đóng gói bằng **Capacitor 7 + Vite + React 19 + Tailwind CSS 4**, sẵn sàng build file `.apk` (cài thử) và `.aab` (tải lên Google Play / CH Play).

## Cấu trúc thư mục

- `src/components/` — Toàn bộ giao diện Smart Lotus (Học sinh, Giáo viên, Admin, Lớp học, Khảo sát đầu vào, Bài tập, QR, AI generator).
- `src/game-level-map/` — Bản đồ 100 màn chơi hoa sen (được chuyển từ `codeSmrtltv2-main/ui_game_level`).
- `src/lib/` — Logic client, API client (`api.ts`), Supabase mobile PKCE (`supabase.ts`), cấu hình máy chủ động (`mobile-config.ts`).
- `src/mobile/MobileShell.tsx` — Lớp vỏ native Android: SplashScreen, StatusBar `#7c3aed`, nút Back phần cứng, theo dõi mất mạng, deep link OAuth & QR, modal cấu hình URL backend khi test.
- `src/styles/` — `globals.css`, `game-map.css` và `mobile.css` (safe-area notch, touch, responsive mobile).
- `public/images/` — Toàn bộ ảnh bản đồ và biểu tượng được đóng gói sẵn trong APK/AAB.
- `android/` — Dự án Android native (`vn.smartlotus.app`) mở bằng Android Studio.
- `store-assets/` — Biểu tượng CH Play `play-store-icon-512.png` và ảnh bìa `feature-graphic-1024x500.png`.

## 1. Cấu hình biến môi trường

Sao chép `.env.example` thành `.env`:

```powershell
cd mobile
Copy-Item .env.example .env
```

Điền các giá trị:
- `VITE_API_BASE_URL`: URL **HTTPS** công khai của backend Next.js Smart Lotus (khi test bằng Android Emulator dùng `http://10.0.2.2:3000`; khi test bằng điện thoại cùng Wi-Fi dùng `http://<IP-LAN>:3000`).
- `VITE_SUPABASE_URL`: Project URL của Supabase.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: Publishable / Anon key của Supabase.
- `VITE_DEEP_LINK_REDIRECT_URL`: `vn.smartlotus.app://auth-callback` (nhớ thêm URL này vào **Supabase → Authentication → URL Configuration → Redirect URLs**).

> **Lưu ý:** Backend Next.js cần bật CORS cho origin `https://localhost` (Android Capacitor) nếu gọi API khác domain.

## 2. Chạy thử giao diện mobile trên trình duyệt

```powershell
cd mobile
npm run dev
```

Mở `http://localhost:5173` (bật chế độ điện thoại trong DevTools `Ctrl+Shift+M` để xem trước). Các request `/api/*` được proxy tới `VITE_DEV_PROXY_TARGET` (mặc định `http://127.0.0.1:3000`).

## 3. Build & đồng bộ vào dự án Android

```powershell
cd mobile
npm run android:sync
```

Nếu chưa có thư mục `android/` hoặc cần tạo lại icon/splash:

```powershell
npm run android:icons
```

## 4. Build file APK / AAB trên Android Studio (để cài máy & đăng CH Play)

Do máy hiện tại chưa cài Android Studio / Android SDK, bạn cần cài **Android Studio** (có Android SDK & Gradle), sau đó:

1. Mở dự án Android:
   ```powershell
   cd mobile
   npm run cap:open
   ```
   (hoặc mở trực tiếp thư mục `mobile/android` trong Android Studio).
2. Chờ Android Studio đồng bộ Gradle xong.
3. **Build file `.apk` cài thử trên điện thoại:**
   - Chọn **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
   - File `.apk` nằm ở `mobile/android/app/build/outputs/apk/debug/app-debug.apk`.
4. **Build file `.aab` (Android App Bundle) tải lên CH Play:**
   - Sao chép `mobile/android/keystore.properties.example` thành `mobile/android/keystore.properties` và điền thông tin keystore của bạn (hoặc tạo keystore mới bằng lệnh bên dưới):
     ```powershell
     keytool -genkey -v -keystore smart-lotus-release.jks -alias smart-lotus -keyalg RSA -keysize 2048 -validity 10000
     ```
   - Trong Android Studio chọn **Build → Generate Signed Bundle / APK... → Android App Bundle → release**.
   - File `.aab` tạo ra tại `mobile/android/app/build/outputs/bundle/release/app-release.aab`.

## 5. Checklist trước khi phát hành lên Google Play Console (CH Play)

- [ ] Backend Next.js & Supabase chạy ổn định trên tên miền **HTTPS** công khai (không dùng HTTP khi phát hành).
- [ ] Đã thêm `vn.smartlotus.app://auth-callback` vào Supabase Redirect URLs.
- [ ] Đã bật CORS cho origin `https://localhost` trên API backend.
- [ ] Đã có trang **Chính sách quyền riêng tư (Privacy Policy)** công khai trên web.
- [ ] Đã khai báo mục **An toàn dữ liệu (Data Safety)** và quyền `CAMERA` (chỉ dùng để quét mã QR vào lớp học).
- [ ] Đã tạo tài khoản Google Play Console (\$25 một lần) và tải lên:
  - File `app-release.aab` đã ký bằng keystore release.
  - Icon 512×512: `store-assets/play-store-icon-512.png`.
  - Feature Graphic 1024×500: `store-assets/feature-graphic-1024x500.png`.
  - Tối thiểu 2 ảnh chụp màn hình điện thoại (16:9 hoặc 9:16).
- [ ] Cung cấp 1 tài khoản học sinh/giáo viên demo trong mục **App access** để Google duyệt ứng dụng.
- [ ] Lưu giữ file keystore `.jks` ở nơi an toàn (bắt buộc khi cập nhật phiên bản mới; tăng `versionCode` trong `android/app/build.gradle` mỗi lần phát hành).

