# راهنمای ساخت فایل نصبی اندروید (APK) با Capacitor 8

پروژهٔ «سفر ریاضی دوم» طوری طراحی شده است که بدون افزودن هیچ وابستگی سنگینی به `package.json`، با **Capacitor 8** به یک فایل APK فوق‌سبک و ۱۰۰٪ آفلاین تبدیل شود.

## ۱. مشخصات سازگاری با اندروید ۱۵+ (صفحات حافظهٔ `16 KB`)
- **Java:** نسخهٔ `21` (Temurin)
- **AGP (Android Gradle Plugin):** `8.5.1+`
- **NDK:** `r28+` (تنظیم پیش‌فرض ترازبندی `16 KB` برای کتابخانه‌های بومی)
- **بسته‌بندی `jniLibs`:** `useLegacyPackaging = false`
- **نام بسته (`appId`):** `io.github.safarriazi2.app` (در `capacitor.config.json`)
- **مسیر وب (`webDir`):** `dist`

## ۲. ساخت خودکار در GitHub Actions (توصیه‌شده)
1. یک تگ انتشار بزنید:
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
   (یا از تب **Actions → Build Android APK (Capacitor 8) → Run workflow** اجرا کنید.)
2. فایل `safar-riazi-2-v1.0.0.apk` در بخش **Artifacts** و روی تگ‌های `v*` در **GitHub Releases** پیوست می‌شود.

## ۳. ساخت دستی روی سیستم دارای اینترنت
```bash
npm run build
npm install --no-save @capacitor/core@^8.0.0 @capacitor/cli@^8.0.0 @capacitor/android@^8.0.0
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
```
برای نسخهٔ نهایی فروشگاه (`release`)، کلید امضای اختصاصی (`keystore`) را **بیرون از مخزن Git** نگه دارید و از `./gradlew assembleRelease` یا `bundleRelease` استفاده کنید.
