from typing import Callable, Iterable, List, Optional, Type

from fastapi import APIRouter, Depends, Response, status
from pydantic import BaseModel

from ..repositories import MongoRepository
from ..utils import csv_response, not_found

ALL_ACTIONS = ("list", "get", "create", "update", "delete")


def crud_router(
    *,
    name: str,
    repo: Callable[..., MongoRepository],
    out_schema: Type[BaseModel],
    create_schema: Optional[Type[BaseModel]] = None,
    update_schema: Optional[Type[BaseModel]] = None,
    actions: Iterable[str] = ALL_ACTIONS,
    csv_columns: Optional[List[str]] = None,
    label: Optional[str] = None,
    **router_kwargs,
) -> APIRouter:
    """Build standard REST endpoints for one Mongo-backed resource.

    GET /{name}, GET /{name}/{id}, POST /{name}, PATCH /{name}/{id}, DELETE /{name}/{id},
    and GET /{name}.csv when csv_columns is given.
    """
    actions = set(actions)
    label = label or name.rstrip("s").capitalize()
    router = APIRouter(**router_kwargs)

    if "list" in actions:

        @router.get(f"/{name}", response_model=List[out_schema], name=f"list_{name}")
        def list_items(r: MongoRepository = Depends(repo)):
            return r.find()

    if csv_columns:

        @router.get(f"/{name}.csv", name=f"export_{name}")
        def export_items(r: MongoRepository = Depends(repo)):
            return csv_response(r.find(), csv_columns, f"ryz-{name}.csv")

    if "get" in actions:

        @router.get(f"/{name}/{{item_id}}", response_model=out_schema, name=f"get_{name}")
        def get_item(item_id: str, r: MongoRepository = Depends(repo)):
            item = r.get(item_id)
            if not item:
                raise not_found(label)
            return item

    if "create" in actions and create_schema:

        @router.post(
            f"/{name}", response_model=out_schema, status_code=status.HTTP_201_CREATED, name=f"create_{name}"
        )
        def create_item(data: create_schema, r: MongoRepository = Depends(repo)):  # type: ignore[valid-type]
            return r.create(data.model_dump())

    if "update" in actions and update_schema:

        @router.patch(f"/{name}/{{item_id}}", response_model=out_schema, name=f"update_{name}")
        def update_item(item_id: str, data: update_schema, r: MongoRepository = Depends(repo)):  # type: ignore[valid-type]
            item = r.update(item_id, data.model_dump(exclude_unset=True))
            if not item:
                raise not_found(label)
            return item

    if "delete" in actions:

        @router.delete(f"/{name}/{{item_id}}", status_code=status.HTTP_204_NO_CONTENT, name=f"delete_{name}")
        def delete_item(item_id: str, r: MongoRepository = Depends(repo)):
            if not r.delete(item_id):
                raise not_found(label)
            return Response(status_code=status.HTTP_204_NO_CONTENT)

    return router
