import logo from "@/assets/logo.png";

export default function SimpleLogoDisplay() {
  return (
    <div className="flex items-center justify-center">
      <a
        href="https://www.finum.eu/"
        target="_blank"
        rel="noopener noreferrer"
        className="transition-transform hover:scale-105 active:scale-95 cursor-pointer"
        aria-label="Zum Shop"
      >
        <img 
          src={logo} 
          alt="Reinsch & Held" 
          className="w-48 h-48 object-contain"
        />
      </a>
    </div>
  );
}
