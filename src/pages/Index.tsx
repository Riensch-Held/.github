import { useState, useEffect } from "react";
import { LogoAnimation } from "@/components/LogoAnimation";
import DepartmentSelection from "./DepartmentSelection";

const Index = () => {
  const [showAnimation, setShowAnimation] = useState(true);

  return (
    <>
      {showAnimation && (
        <LogoAnimation onComplete={() => setShowAnimation(false)} />
      )}
      {!showAnimation && <DepartmentSelection />}
    </>
  );
};

export default Index;
