from typing import List

from .base import Document, MongoRepository


class NewsRepository(MongoRepository):
    collection_name = "news"

    def published(self, limit: int = 12) -> List[Document]:
        return self.find({"published": True}, limit=limit)
