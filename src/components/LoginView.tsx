import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Shield, Lock, User, AlertCircle, CheckCircle2, CloudLightning } from "lucide-react";

interface LoginViewProps {
  onLoginSuccess: (token: string, username: string) => void;
}

export default function LoginView({ onLoginSuccess }: LoginViewProps) {
  const [isInitialized, setIsInitialized] = useState<boolean | null>(null);
  const [isRegisterMode, setIsRegisterMode] = useState<boolean>(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Check setup status on load
  const checkSetupStatus = async () => {
    try {
      const res = await fetch("/api/auth/setup-status");
      const data = await res.json();
      setIsInitialized(data.initialized);
      setIsRegisterMode(!data.initialized); // Auto enter register mode if not initialized
    } catch (err) {
      console.error("Error checking setup status:", err);
      setIsInitialized(true); // Fallback
    }
  };

  useEffect(() => {
    checkSetupStatus();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError("请输入用户名和密码");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "登录失败");
      }

      onLoginSuccess(data.token, data.username);
    } catch (err: any) {
      setError(err.message || "连接服务器失败，请检查网络");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password || !confirmPassword) {
      setError("请填写所有必填字段");
      return;
    }

    if (password.length < 6) {
      setError("密码长度至少需要 6 个字符");
      return;
    }

    if (password !== confirmPassword) {
      setError("两次填写的密码不一致");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "注册管理员失败");
      }

      setSuccessMsg("管理员账号注册成功！正在为您跳转到登录...");
      setTimeout(() => {
        setSuccessMsg(null);
        setIsRegisterMode(false);
        setIsInitialized(true);
        setPassword("");
        setConfirmPassword("");
      }, 2000);
    } catch (err: any) {
      setError(err.message || "注册失败，请重试");
    } finally {
      setLoading(false);
    }
  };

  if (isInitialized === null) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-slate-900 mb-4"></div>
        <span className="text-sm text-slate-500 font-medium">正在检测相册网盘状态...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center px-4 py-12 relative overflow-hidden font-sans">
      {/* Visual background accents */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-100 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob"></div>
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-100 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob [animation-delay:2s]"></div>

      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden z-10"
      >
        <div className="bg-slate-900 px-6 py-8 text-center text-white relative">
          <div className="absolute top-3 right-3 bg-slate-800/80 p-1.5 rounded-full text-slate-400">
            <CloudLightning className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mx-auto bg-slate-800 w-12 h-12 rounded-xl flex items-center justify-center mb-4 border border-slate-700">
            <Shield className="w-6 h-6 text-indigo-400" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">
            {isRegisterMode ? "初始化管理员账号" : "个人相册网盘"}
          </h1>
          <p className="text-xs text-slate-400 mt-2 font-light">
            {isRegisterMode 
              ? "系统初次运行，请设置唯一的管理员凭证" 
              : "私密空间 · 访问相册需进行身份验证"}
          </p>
        </div>

        <div className="p-6 sm:p-8">
          <AnimatePresence mode="wait">
            {error && (
              <motion.div
                key="err"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-4 p-3 bg-red-50 border-l-4 border-red-500 rounded-md text-red-700 text-xs flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </motion.div>
            )}

            {successMsg && (
              <motion.div
                key="success"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-4 p-3 bg-emerald-50 border-l-4 border-emerald-500 rounded-md text-emerald-800 text-xs flex items-start gap-2.5"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={isRegisterMode ? handleRegister : handleLogin} className="space-y-5">
            <div>
              <label htmlFor="username" className="block text-xs font-medium text-slate-600 mb-1.5">
                用户名
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
                </div>
                <input
                  id="username"
                  type="text"
                  required
                  placeholder="请输入用户名"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent transition-all duration-150"
                  autoComplete="username"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-slate-600 mb-1.5">
                密码
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id="password"
                  type="password"
                  required
                  placeholder={isRegisterMode ? "设置登录密码 (至少6位)" : "请输入登录密码"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent transition-all duration-150"
                  autoComplete="current-password"
                />
              </div>
            </div>

            {isRegisterMode && (
              <div>
                <label htmlFor="confirmPassword" className="block text-xs font-medium text-slate-600 mb-1.5">
                  确认密码
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="confirmPassword"
                    type="password"
                    required
                    placeholder="再次确认您的密码"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent transition-all duration-150"
                    autoComplete="new-password"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-medium py-2.5 px-4 rounded-xl text-sm transition-all duration-150 shadow-md hover:shadow-lg disabled:bg-slate-300 disabled:cursor-not-allowed flex items-center justify-center"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : isRegisterMode ? (
                "注册并登录管理员"
              ) : (
                "立即登入"
              )}
            </button>
          </form>

          {!isRegisterMode && !isInitialized && (
            <div className="mt-6 text-center">
              <button
                type="button"
                onClick={() => setIsRegisterMode(true)}
                className="text-xs text-indigo-600 hover:text-indigo-500 font-medium transition-colors"
              >
                去创建新管理员账号 →
              </button>
            </div>
          )}
        </div>
      </motion.div>
      
      <p className="text-[10px] text-slate-400 mt-8 z-10 font-mono">
        LOCAL_VAULT_ENGINE // v1.0.0
      </p>
    </div>
  );
}
