# Ava – AI Texting Companion 💬

**Ava** is an AI-powered texting companion designed to feel like chatting with a real friend. Built with a conversational personality, Ava keeps interactions casual, warm, and natural through short, friendly messages.

\<p align="center">   \<a href="[https://ava-mcn2.onrender.com](https://ava-mcn2.onrender.com)">\<strong>🚀 Live Demo\</strong>\</a> \</p>

## ✨ Features

- **Natural Conversations:** Friendly, casual, human-like texting experience.
- **Personalized Interaction:** Remembers your name within the conversation and asks thoughtful follow-up questions.
- **AI-Powered Responses:** Generates contextual replies using an OpenAI-compatible language model API.
- **Streaming Responses:** Displays AI-generated messages as they arrive.
- **Responsive Interface:** Clean, user-friendly chat interface.
- **Secure API Handling:** Keeps API credentials on the backend using environment variables.

## 🛠️ Tech Stack

| Technology            | Purpose                |
| --------------------- | ---------------------- |
| TypeScript            | Backend development    |
| Bun                   | Runtime and server     |
| HTML5                 | Frontend structure     |
| CSS3                  | Styling and layout     |
| JavaScript            | Frontend interactions  |
| OpenAI-Compatible API | AI response generation |
| Render                | Cloud deployment       |

## 📁 Project Structure

```text
lu03-rag/
│
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js
│
├── server.ts
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

## ⚙️ Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/Issac038/Ava.git
cd Ava
```

### 2. Install Dependencies

Make sure Bun is installed.

```bash
bun install
```

### 3. Configure Environment Variables

Create a `.env` file in the project root.

```env
OPENAI_API_KEY=your_api_key
OPENAI_MODEL=your_model_name
OPENAI_BASE_URL=your_api_base_url
PORT=3000
```

**Environment Variables:**

| Variable          | Description               |
| ----------------- | ------------------------- |
| `OPENAI_API_KEY`  | API authentication key    |
| `OPENAI_MODEL`    | Language model identifier |
| `OPENAI_BASE_URL` | API provider endpoint     |
| `PORT`            | Local server port         |

### 4. Run the Application

Start the development server:

```bash
bun run dev
```

Or start the application normally:

```bash
bun run start
```

### 5. Open in Browser

```text
http://localhost:3000
```

## 🔌 API Endpoints

| Method | Endpoint      | Description                                   |
| ------ | ------------- | --------------------------------------------- |
| GET    | `/api/status` | Checks API configuration and selected model   |
| POST   | `/api/chat`   | Processes messages and generates AI responses |

### Chat Request Example

```json
{
  "messages": [
    {
      "role": "user",
      "content": "Hi! My name is Issac."
    }
  ]
}
```

## ☁️ Deployment

Ava is deployed using **Render**.

**Live Application:** [https://ava-mcn2.onrender.com](https://ava-mcn2.onrender.com)

The application serves the frontend and backend from a single deployed service.

## 🔐 Security

- API keys are stored in environment variables.
- `.env` is excluded from Git using `.gitignore`.
- API credentials are handled by the backend rather than exposed in frontend code.

## 👨‍💻 Author

**Issac Antony Edison**

- GitHub: [@Issac038](https://github.com/Issac038)
- Project Repository: [Ava](https://github.com/Issac038/Ava)

---

\<p align="center">
&#x20; Made with ❤️ and AI
\</p>
