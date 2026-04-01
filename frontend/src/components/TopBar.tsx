import useAppStore from "../store/useAppStore";
import UserMenu from "./UserMenu";

export default function Topbar() {
  const { docs } = useAppStore();
  return (
    <header className="flex items-center justify-between p-3 border-b border-border sticky top-0 bg-bg/80 backdrop-blur z-10">
      <div className="md:hidden"><span className="font-bold">Legal Sandbox</span></div>
      <div className="flex items-center gap-3">
        <div className="text-sm text-muted">Документов: {docs.length}</div>
        <UserMenu />
      </div>
    </header>
  );
}