import os
from dotenv import load_dotenv
from emergentintegrations.llm.chat import LlmChat, UserMessage

load_dotenv()

KEY = os.environ["EMERGENT_LLM_KEY"]
PROVIDER = os.environ.get("LLM_PROVIDER", "anthropic")
MODEL = os.environ.get("LLM_MODEL", "claude-sonnet-4-6")


async def ask(system: str, prompt: str, session_id: str = "conicorn") -> str:
    chat = LlmChat(api_key=KEY, session_id=session_id, system_message=system).with_model(
        PROVIDER, MODEL
    )
    resp = await chat.send_message(UserMessage(text=prompt))
    return resp if isinstance(resp, str) else str(resp)
