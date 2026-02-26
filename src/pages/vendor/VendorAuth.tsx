import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { setOrganizerToken } from "@/services/api";
import { Eye, EyeOff } from "lucide-react";
import tazakerIcon from "@/assets/tazaker-icon-new.jpeg";

export default function VendorAuth() {
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  const [loginData, setLoginData] = useState({ email: "", password: "" });
  const [signupData, setSignupData] = useState({ email: "", password: "", organizationName: "" });

  const simulateAuth = async (email: string, successMsg: string, orgName?: string) => {
    setScanning(true);
    await new Promise(resolve => setTimeout(resolve, 1500));
    setScanning(false);
    const demoToken = `demo_${Date.now()}_${btoa(email)}`;
    setOrganizerToken(demoToken);
    localStorage.setItem('organizerEmail', email);
    if (orgName) localStorage.setItem('organizerName', orgName);
    toast({ title: successMsg });
    navigate("/vendor/dashboard");
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginData.email || !loginData.password) {
      toast({ title: "Missing fields", description: "Please fill in all fields", variant: "destructive" });
      return;
    }
    setLoading(true);
    try { await simulateAuth(loginData.email, "Welcome back!"); }
    catch { toast({ title: "Login failed", variant: "destructive" }); }
    finally { setLoading(false); }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signupData.email || !signupData.password || !signupData.organizationName) {
      toast({ title: "Missing fields", description: "Please fill in all fields", variant: "destructive" });
      return;
    }
    if (signupData.password.length < 6) {
      toast({ title: "Password too short", description: "Minimum 6 characters", variant: "destructive" });
      return;
    }
    setLoading(true);
    try { await simulateAuth(signupData.email, "Account created!", signupData.organizationName); }
    catch { toast({ title: "Signup failed", variant: "destructive" }); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      <Navigation />

      <section className="pt-32 pb-20 container mx-auto px-4">
        <div className="max-w-md mx-auto">
          <div className="text-center mb-8">
            <img src={tazakerIcon} alt="tazaker" className="h-14 w-14 rounded-full mx-auto mb-4" />
            <h1 className="text-2xl font-heading text-white mb-2">ORGANIZER PORTAL</h1>
            <p className="text-zinc-500 font-light text-[15px]">Manage your events and track sales</p>
          </div>

          {/* Scanning overlay */}
          {scanning && (
            <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xl flex items-center justify-center">
              <div className="text-center">
                <div className="w-20 h-20 mx-auto mb-6 relative">
                  <div className="absolute inset-0 rounded-full border-2 border-primary/30" />
                  <div className="absolute inset-0 rounded-full border-t-2 border-primary animate-spin" />
                  <div className="absolute inset-2 rounded-full bg-primary/10 flex items-center justify-center">
                    <div className="w-full h-0.5 bg-primary/60 scan-animation" />
                  </div>
                </div>
                <p className="text-white font-heading text-[14px] tracking-wider">SCANNING...</p>
                <p className="text-zinc-500 text-[13px] font-light mt-1">Verifying credentials</p>
              </div>
            </div>
          )}

          <div className="rounded-2xl bg-white/[0.03] backdrop-blur-xl border border-white/8 p-8">
            <Tabs defaultValue="login" className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-6 bg-white/5 border border-white/8">
                <TabsTrigger value="login" className="data-[state=active]:bg-white/10 data-[state=active]:text-white text-zinc-500">Login</TabsTrigger>
                <TabsTrigger value="signup" className="data-[state=active]:bg-white/10 data-[state=active]:text-white text-zinc-500">Sign Up</TabsTrigger>
              </TabsList>

              <TabsContent value="login">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <Label className="text-zinc-400 font-light text-[13px]">Email</Label>
                    <Input type="email" placeholder="your@email.com" value={loginData.email}
                      onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                      className="bg-white/5 border-white/10 text-white placeholder:text-zinc-600 focus:border-primary/50" required />
                  </div>
                  <div className="relative">
                    <Label className="text-zinc-400 font-light text-[13px]">Password</Label>
                    <div className="relative">
                      <Input type={showPassword ? "text" : "password"} placeholder="••••••••" value={loginData.password}
                        onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                        className="bg-white/5 border-white/10 text-white placeholder:text-zinc-600 pr-10 focus:border-primary/50" required />
                      <button type="button" onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <Button type="submit" className="w-full bg-primary hover:bg-primary/90 h-11" disabled={loading}>
                    {loading ? "Authenticating..." : "Login"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="signup">
                <form onSubmit={handleSignup} className="space-y-4">
                  <div>
                    <Label className="text-zinc-400 font-light text-[13px]">Organization Name</Label>
                    <Input placeholder="Your Company" value={signupData.organizationName}
                      onChange={(e) => setSignupData({ ...signupData, organizationName: e.target.value })}
                      className="bg-white/5 border-white/10 text-white placeholder:text-zinc-600 focus:border-primary/50" required />
                  </div>
                  <div>
                    <Label className="text-zinc-400 font-light text-[13px]">Email</Label>
                    <Input type="email" placeholder="your@email.com" value={signupData.email}
                      onChange={(e) => setSignupData({ ...signupData, email: e.target.value })}
                      className="bg-white/5 border-white/10 text-white placeholder:text-zinc-600 focus:border-primary/50" required />
                  </div>
                  <div className="relative">
                    <Label className="text-zinc-400 font-light text-[13px]">Password</Label>
                    <div className="relative">
                      <Input type={showPassword ? "text" : "password"} placeholder="••••••••" value={signupData.password}
                        onChange={(e) => setSignupData({ ...signupData, password: e.target.value })}
                        className="bg-white/5 border-white/10 text-white placeholder:text-zinc-600 pr-10 focus:border-primary/50" required />
                      <button type="button" onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <Button type="submit" className="w-full bg-primary hover:bg-primary/90 h-11" disabled={loading}>
                    {loading ? "Creating account..." : "Sign Up"}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>

            <div className="mt-6 space-y-2">
              <div className="relative">
                <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-white/10" /></div>
                <div className="relative flex justify-center text-xs"><span className="bg-[#0a0a0a] px-3 text-zinc-600">or continue with</span></div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" className="bg-white/5 border-white/10 text-white hover:bg-white/10 h-10 text-[13px] font-light">
                  <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                  Google
                </Button>
                <Button variant="outline" className="bg-white/5 border-white/10 text-white hover:bg-white/10 h-10 text-[13px] font-light">
                  <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/></svg>
                  Apple
                </Button>
              </div>
            </div>

            <p className="text-xs text-zinc-600 text-center mt-4 font-light">
              Demo mode — any credentials will work
            </p>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
