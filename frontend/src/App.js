import { useEffect } from "react";
import "@/App.css";

const Home = () => {
  useEffect(() => {
    window.location.replace("/game/index.html");
  }, []);

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "#f7ebe8",
      fontFamily: '"PingFang SC", "Lantinghei SC", "Microsoft YaHei", sans-serif',
      color: "#e54b4b",
      fontSize: "18px",
    }}>
      正在打开惊喜... 💌
    </div>
  );
};

function App() {
  return <Home />;
}

export default App;
