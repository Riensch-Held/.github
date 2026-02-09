import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { 
  User, Mail, Bell, Shield, Palette, 
  Download, Trash2, Lock, Sparkles
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { ProfilePictureUpload } from "@/components/profile/ProfilePictureUpload";
import { AISuggestions } from "@/components/profile/AISuggestions";
import { QRCodeGenerator } from "@/components/profile/QRCodeGenerator";
import { SecurityDashboard } from "@/components/profile/SecurityDashboard";
import { 
  AlertDialog, 
  AlertDialogAction, 
  AlertDialogCancel, 
  AlertDialogContent, 
  AlertDialogDescription, 
  AlertDialogFooter, 
  AlertDialogHeader, 
  AlertDialogTitle, 
  AlertDialogTrigger 
} from "@/components/ui/alert-dialog";

interface ExtendedProfile {
  id: string;
  full_name: string;
  username: string | null;
  bio: string | null;
  department: string;
  avatar_url: string | null;
  cover_photo_url: string | null;
  personnel_number: string | null;
  status: string;
  theme_color: string;
  notification_email: boolean;
  notification_push: boolean;
  notification_sms: boolean;
  privacy_hide_profile: boolean;
  two_factor_enabled: boolean;
  language: string;
  region: string;
  accessibility_font_size: number;
  accessibility_contrast: number;
  accessibility_screen_reader: boolean;
  gamification_progress: number;
  public_profile: boolean;
  custom_url: string | null;
  secondary_email: string | null;
  ai_suggestions_enabled: boolean;
}

export default function UserProfile() {
  const [profile, setProfile] = useState<ExtendedProfile | null>(null);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const { toast } = useToast();

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      setEmail(user.email || "");

      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (error) throw error;
      setProfile(data);
    } catch (error) {
      console.error("Error fetching profile:", error);
      toast({
        title: "Error",
        description: "Could not load profile",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!profile) return;
    setSaving(true);

    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: profile.full_name,
          username: profile.username,
          bio: profile.bio,
          status: profile.status,
          theme_color: profile.theme_color,
          notification_email: profile.notification_email,
          notification_push: profile.notification_push,
          notification_sms: profile.notification_sms,
          privacy_hide_profile: profile.privacy_hide_profile,
          two_factor_enabled: profile.two_factor_enabled,
          language: profile.language,
          region: profile.region,
          accessibility_font_size: profile.accessibility_font_size,
          accessibility_contrast: profile.accessibility_contrast,
          accessibility_screen_reader: profile.accessibility_screen_reader,
          public_profile: profile.public_profile,
          custom_url: profile.custom_url,
          secondary_email: profile.secondary_email,
          ai_suggestions_enabled: profile.ai_suggestions_enabled,
          updated_at: new Date().toISOString(),
        })
        .eq("id", profile.id);

      if (error) throw error;

      toast({
        title: "Profile Saved",
        description: "Your changes have been saved successfully"
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Could not save profile",
        variant: "destructive"
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (url: string) => {
    if (!profile) return;
    
    const { error } = await supabase
      .from("profiles")
      .update({ avatar_url: url })
      .eq("id", profile.id);

    if (error) {
      toast({
        title: "Error",
        description: "Could not update avatar",
        variant: "destructive"
      });
    } else {
      setProfile({ ...profile, avatar_url: url });
    }
  };

  const downloadAccountData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const data = {
        profile,
        email,
        exportDate: new Date().toISOString()
      };

      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `profile-data-${Date.now()}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast({
        title: "Data Downloaded",
        description: "Your account data has been downloaded"
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Could not download data",
        variant: "destructive"
      });
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== "Delete account") {
      toast({
        title: "Confirmation Required",
        description: 'Please type "Delete account" to confirm',
        variant: "destructive"
      });
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase.from("profiles").delete().eq("id", user.id);
      
      toast({
        title: "Account Deleted",
        description: "Your account has been permanently deleted"
      });

      await supabase.auth.signOut();
      window.location.href = "/";
    } catch (error) {
      toast({
        title: "Error",
        description: "Could not delete account",
        variant: "destructive"
      });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!profile) return null;

  const profileCompleteness = Math.round(
    ((profile.full_name ? 1 : 0) +
    (profile.username ? 1 : 0) +
    (profile.bio ? 1 : 0) +
    (profile.avatar_url ? 1 : 0) +
    (profile.custom_url ? 1 : 0)) / 5 * 100
  );

  const profileUrl = profile.custom_url 
    ? `${window.location.origin}/profile/${profile.custom_url}`
    : `${window.location.origin}/profile/${profile.id}`;

  return (
    <div className="space-y-6 max-w-6xl mx-auto p-6">
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-6 items-center md:items-start">
            <ProfilePictureUpload
              currentUrl={profile.avatar_url}
              userName={profile.full_name}
              onUpload={handleAvatarUpload}
            />

            <div className="flex-1 space-y-4 text-center md:text-left">
              <div className="flex items-center justify-center md:justify-start gap-3 flex-wrap">
                <h1 className="text-3xl font-bold">{profile.full_name}</h1>
                <Badge variant={profile.status === "online" ? "default" : "secondary"}>
                  {profile.status}
                </Badge>
                {profile.gamification_progress > 0 && (
                  <Badge variant="outline">
                    <Sparkles className="h-3 w-3 mr-1" />
                    Level {Math.floor(profile.gamification_progress / 20) + 1}
                  </Badge>
                )}
              </div>
              
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-muted-foreground justify-center md:justify-start">
                  <Mail className="h-4 w-4" />
                  {email}
                </div>
                {profile.username && (
                  <div className="flex items-center gap-2 text-muted-foreground justify-center md:justify-start">
                    <User className="h-4 w-4" />
                    @{profile.username}
                  </div>
                )}
              </div>

              {profile.bio && (
                <p className="text-muted-foreground">{profile.bio}</p>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span>Profile Completeness</span>
                  <span className="font-medium">{profileCompleteness}%</span>
                </div>
                <Progress value={profileCompleteness} />
              </div>

              <div className="flex flex-wrap gap-2 justify-center md:justify-start items-center">
                <QRCodeGenerator 
                  profileUrl={profileUrl}
                  userName={profile.full_name}
                />
                <Button variant="outline" size="sm" onClick={downloadAccountData}>
                  <Download className="mr-2 h-4 w-4" />
                  Download Data
                </Button>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={profile.public_profile}
                    onCheckedChange={(checked) => setProfile({ ...profile, public_profile: checked })}
                  />
                  <span className="text-sm">Public Profile</span>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="profile" className="space-y-6">
        <TabsList className="grid w-full grid-cols-2 md:grid-cols-6">
          <TabsTrigger value="profile">
            <User className="h-4 w-4 mr-2" />
            <span className="hidden md:inline">Profile</span>
          </TabsTrigger>
          <TabsTrigger value="notifications">
            <Bell className="h-4 w-4 mr-2" />
            <span className="hidden md:inline">Notifications</span>
          </TabsTrigger>
          <TabsTrigger value="privacy">
            <Shield className="h-4 w-4 mr-2" />
            <span className="hidden md:inline">Privacy</span>
          </TabsTrigger>
          <TabsTrigger value="appearance">
            <Palette className="h-4 w-4 mr-2" />
            <span className="hidden md:inline">Appearance</span>
          </TabsTrigger>
          <TabsTrigger value="security">
            <Lock className="h-4 w-4 mr-2" />
            <span className="hidden md:inline">Security</span>
          </TabsTrigger>
          <TabsTrigger value="ai">
            <Sparkles className="h-4 w-4 mr-2" />
            <span className="hidden md:inline">AI</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
              <CardDescription>Update your personal details</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input
                    id="fullName"
                    value={profile.full_name}
                    onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="username">Username</Label>
                  <Input
                    id="username"
                    value={profile.username || ""}
                    onChange={(e) => setProfile({ ...profile, username: e.target.value })}
                    placeholder="@username"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" value={email} disabled />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="secondaryEmail">Secondary Email</Label>
                  <Input
                    id="secondaryEmail"
                    type="email"
                    value={profile.secondary_email || ""}
                    onChange={(e) => setProfile({ ...profile, secondary_email: e.target.value })}
                    placeholder="backup@example.com"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="customUrl">Custom URL</Label>
                  <Input
                    id="customUrl"
                    value={profile.custom_url || ""}
                    onChange={(e) => setProfile({ ...profile, custom_url: e.target.value })}
                    placeholder="my-profile"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="status">Status</Label>
                  <Select value={profile.status} onValueChange={(value) => setProfile({ ...profile, status: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="online">Online</SelectItem>
                      <SelectItem value="offline">Offline</SelectItem>
                      <SelectItem value="invisible">Invisible</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="bio">Bio</Label>
                <Textarea
                  id="bio"
                  value={profile.bio || ""}
                  onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                  placeholder="Tell us about yourself..."
                  rows={4}
                />
              </div>

              <Button onClick={handleSaveProfile} disabled={saving}>
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
              <CardDescription>Choose how you want to be notified</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Email Notifications</p>
                  <p className="text-sm text-muted-foreground">Receive updates via email</p>
                </div>
                <Switch
                  checked={profile.notification_email}
                  onCheckedChange={(checked) => setProfile({ ...profile, notification_email: checked })}
                />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Push Notifications</p>
                  <p className="text-sm text-muted-foreground">Receive push notifications</p>
                </div>
                <Switch
                  checked={profile.notification_push}
                  onCheckedChange={(checked) => setProfile({ ...profile, notification_push: checked })}
                />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">SMS Notifications</p>
                  <p className="text-sm text-muted-foreground">Receive text messages</p>
                </div>
                <Switch
                  checked={profile.notification_sms}
                  onCheckedChange={(checked) => setProfile({ ...profile, notification_sms: checked })}
                />
              </div>
              <Button onClick={handleSaveProfile} disabled={saving}>
                {saving ? "Saving..." : "Save Preferences"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="privacy" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Privacy Settings</CardTitle>
              <CardDescription>Control your privacy and security</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Hide Profile</p>
                  <p className="text-sm text-muted-foreground">Make your profile invisible to others</p>
                </div>
                <Switch
                  checked={profile.privacy_hide_profile}
                  onCheckedChange={(checked) => setProfile({ ...profile, privacy_hide_profile: checked })}
                />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Two-Factor Authentication</p>
                  <p className="text-sm text-muted-foreground">Add an extra layer of security</p>
                </div>
                <Switch
                  checked={profile.two_factor_enabled}
                  onCheckedChange={(checked) => setProfile({ ...profile, two_factor_enabled: checked })}
                />
              </div>
              <Button onClick={handleSaveProfile} disabled={saving}>
                {saving ? "Saving..." : "Save Privacy Settings"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="appearance" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Appearance</CardTitle>
              <CardDescription>Customize the look and feel</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label>Theme Color</Label>
                <div className="flex gap-2 items-center">
                  <Input
                    type="color"
                    value={profile.theme_color}
                    onChange={(e) => setProfile({ ...profile, theme_color: e.target.value })}
                    className="w-20 h-10"
                  />
                  <span className="text-sm text-muted-foreground">{profile.theme_color}</span>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Language</Label>
                <Select value={profile.language} onValueChange={(value) => setProfile({ ...profile, language: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="de">Deutsch</SelectItem>
                    <SelectItem value="en">English</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Region</Label>
                <Select value={profile.region} onValueChange={(value) => setProfile({ ...profile, region: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="EU">Europe</SelectItem>
                    <SelectItem value="US">United States</SelectItem>
                    <SelectItem value="ASIA">Asia</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Font Size: {profile.accessibility_font_size}px</Label>
                <Slider
                  value={[profile.accessibility_font_size]}
                  onValueChange={([value]) => setProfile({ ...profile, accessibility_font_size: value })}
                  min={12}
                  max={24}
                  step={1}
                />
              </div>

              <div className="space-y-2">
                <Label>Contrast: {profile.accessibility_contrast}%</Label>
                <Slider
                  value={[profile.accessibility_contrast]}
                  onValueChange={([value]) => setProfile({ ...profile, accessibility_contrast: value })}
                  min={50}
                  max={150}
                  step={10}
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Screen Reader Mode</p>
                  <p className="text-sm text-muted-foreground">Optimize for screen readers</p>
                </div>
                <Switch
                  checked={profile.accessibility_screen_reader}
                  onCheckedChange={(checked) => setProfile({ ...profile, accessibility_screen_reader: checked })}
                />
              </div>

              <Button onClick={handleSaveProfile} disabled={saving}>
                {saving ? "Saving..." : "Save Appearance"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="space-y-6">
          <SecurityDashboard />

          <Card>
            <CardHeader>
              <CardTitle className="text-destructive">Danger Zone</CardTitle>
              <CardDescription>Irreversible actions</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" className="w-full">
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete Account
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This action cannot be undone. This will permanently delete your account
                      and remove all your data from our servers.
                      
                      <div className="mt-4 space-y-2">
                        <Label htmlFor="deleteConfirm">
                          Type "Delete account" to confirm:
                        </Label>
                        <Input
                          id="deleteConfirm"
                          value={deleteConfirmText}
                          onChange={(e) => setDeleteConfirmText(e.target.value)}
                          placeholder="Delete account"
                        />
                      </div>
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleDeleteAccount}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      Delete Account
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ai" className="space-y-6">
          <AISuggestions 
            profileData={{
              full_name: profile.full_name,
              bio: profile.bio,
              username: profile.username,
              department: profile.department,
              email,
              completeness: profileCompleteness
            }}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
