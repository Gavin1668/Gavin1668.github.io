/* 身份服务配置：填这两个值，登录就通了。留空时页面只显示说明，不会假装能登录。
   1. 去 https://supabase.com 建一个项目（免费）
   2. Project Settings → API 里复制 Project URL 和 anon public key
   3. 粘到下面两行，推到 main 分支，等 Actions 跑完
   4. 在 Supabase → Authentication → Providers 里打开 Email；要 GitHub 登录就把 GitHub OAuth App 的
      Client ID / Secret 填进 GitHub provider，回调地址填 https://<你的域名>/ 和 https://<项目>.supabase.co/auth/v1/callback */
window.BFQ_AUTH = {
  supabaseUrl: "",
  supabaseAnonKey: "",
  siteName: "Gavin"
};
