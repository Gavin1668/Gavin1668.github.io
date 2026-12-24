/* 身份服务配置：接的是这个博客以前用的 Supabase 项目（GitHub 和邮箱登录都已开）
   supabaseUrl / supabaseAnonKey 本来就是设计给浏览器公开用的，写在这里不涉密；
   真正不能外泄的是 service_role key 和数据库密码，别往仓库里放。
   Supabase 后台要核对一处：Authentication → URL Configuration 的 Redirect URLs
   里要有 https://www.bfqut.cn/**，否则 GitHub 跳回来会被拦。 */
window.BFQ_AUTH = {
  supabaseUrl: "https://ubayfumncfhsthhamweb.supabase.co",
  supabaseAnonKey: "sb_publishable_1F1LOUY4IVLKijabTgYZmQ_XHMsMFNF",
  siteName: "Gavin"
};
