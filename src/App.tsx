import { useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "@/components/ui/toaster";
import Index from "./pages/Index";
import NewEvent from "./pages/NewEvent";
import Share from "./pages/Share";
import Manage from "./pages/Manage";
import Invite from "./pages/Invite";
import NameCapture from "./pages/NameCapture";
import Photo from "./pages/Photo";
import Details from "./pages/Details";
import Rejected from "./pages/Rejected";
import WaitlistConfirm from "./pages/WaitlistConfirm";
import Legal from "./pages/Legal";
import Contact from "./pages/Contact";
import StopEmails from "./pages/StopEmails";
import NotFound from "./pages/NotFound";

// New pages start at the top instead of keeping the last page's scroll position.
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

const App = () => (
  <BrowserRouter>
    <ScrollToTop />
    <Toaster />
    <Routes>
      <Route path="/" element={<Index />} />
      <Route path="/newevent" element={<NewEvent />} />
      <Route path="/share" element={<Share />} />
      <Route path="/manage/:token" element={<Manage />} />
      <Route path="/invite/:id" element={<Invite />} />
      <Route path="/name/:id" element={<NameCapture />} />
      <Route path="/photo/:id" element={<Photo />} />
      <Route path="/details/:id" element={<Details />} />
      <Route path="/rejected/:id" element={<Rejected />} />
      <Route path="/waitlist-confirm/:id" element={<WaitlistConfirm />} />
      <Route path="/stop-emails/:token" element={<StopEmails />} />
      <Route path="/privacy" element={<Legal page="privacy" />} />
      <Route path="/terms" element={<Legal page="terms" />} />
      <Route path="/cookies" element={<Legal page="cookies" />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  </BrowserRouter>
);

export default App;
