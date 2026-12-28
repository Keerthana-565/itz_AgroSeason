import { Navbar } from "../components/layout/Navbar";
import { Profile } from "../components/modules/Profile";

export default function ProfilePage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <Profile />
    </div>
  );
}
