"""Internal FastAPI service for the BrandScope CatBoost CTR v5 model."""

import os
import secrets
from typing import Optional

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from ctr_model_v5 import CTRRecommender, SUPPORTED_PLATFORMS, SUPPORTED_SEGMENTS


app = FastAPI(title="BrandScope CTR API", version="5.0")
recommender = CTRRecommender()

CAMPAIGN_GOALS = [
    "product_launch",
    "market_expansion",
    "increase_sales",
    "brand_awareness",
]


class CampaignRequest(BaseModel):
    customer_segment: str = Field(..., min_length=1, max_length=100)
    campaign_goal: str = Field(..., min_length=1, max_length=100)
    daily_budget_inr: float = Field(..., gt=0, le=1_000_000_000)
    company: Optional[str] = Field(default=None, max_length=200)


def verify_api_key(x_api_key: Optional[str] = Header(default=None)) -> None:
    expected = os.environ.get("CTR_MODEL_API_KEY")
    if expected and (not x_api_key or not secrets.compare_digest(x_api_key, expected)):
        raise HTTPException(status_code=401, detail="Invalid model service API key")


@app.get("/health")
def health(_: None = Depends(verify_api_key)):
    return {
        "status": "ok",
        "model": "CatBoost v5",
        "metrics": recommender.metrics,
    }


@app.get("/options")
def options(_: None = Depends(verify_api_key)):
    return {
        "customer_segments": SUPPORTED_SEGMENTS,
        "campaign_goals": CAMPAIGN_GOALS,
        "platforms": SUPPORTED_PLATFORMS,
    }


@app.post("/recommend")
def recommend(req: CampaignRequest, _: None = Depends(verify_api_key)):
    try:
        result = recommender.recommend(
            customer_segment=req.customer_segment,
            campaign_goal=req.campaign_goal,
            daily_budget_inr=req.daily_budget_inr,
        )
        result["model_version"] = "CatBoost v5"
        return result
    except Exception as exc:
        raise HTTPException(status_code=500, detail="CTR recommendation failed") from exc


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("CTR_MODEL_PORT", "8000")))
