import BCModuleManagement from "@/components/admin/BCModuleManagement";

export default function BCModules() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">BC Module</h1>
        <p className="text-muted-foreground">
          Business Central Module verwalten
        </p>
      </div>
      <BCModuleManagement />
    </div>
  );
}
