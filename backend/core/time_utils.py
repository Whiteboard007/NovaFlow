from datetime import datetime, timezone


def utc_now() -> datetime:
    """使用 UTC 时间，兼容现有数据库中不带时区的时间列。"""
    return datetime.now(timezone.utc).replace(tzinfo=None)
