"""仅连接校验过的公网地址，保留原始 Host、TLS 主机名与证书校验。"""
import asyncio
import ipaddress
import socket

import httpx

from core.config import settings


class ProviderTransport(httpx.AsyncHTTPTransport):
    def __init__(self, endpoint: str, local: bool = False):
        super().__init__(trust_env=False)
        self.origin = httpx.URL(endpoint)
        self.local = local and bool(settings.OLLAMA_BASE_URL) and endpoint == settings.OLLAMA_BASE_URL.rstrip("/")

    async def handle_async_request(self, request: httpx.Request):
        url = request.url
        if (url.scheme, url.host, url.port) != (self.origin.scheme, self.origin.host, self.origin.port):
            raise httpx.ConnectError("禁止跨站请求")
        if not self.local:
            if url.scheme != "https":
                raise httpx.ConnectError("需要 HTTPS")
            try:
                rows = await asyncio.wait_for(asyncio.get_running_loop().getaddrinfo(
                    url.host, url.port or 443, type=socket.SOCK_STREAM
                ), timeout=8)
                addresses = [ipaddress.ip_address(row[4][0]) for row in rows]
            except (OSError, TimeoutError, ValueError) as exc:
                raise httpx.ConnectError("解析模型地址失败") from exc
            if not addresses or any(not ip.is_global or ip.is_multicast or (
                ip.version == 6 and (ip.ipv4_mapped or ip.sixtofour or ip.teredo
                or ip in ipaddress.ip_network("64:ff9b::/96"))
            ) for ip in addresses):
                raise httpx.ConnectError("模型地址不可用")
            target = min(addresses, key=lambda ip: ip.version)
            request.extensions["sni_hostname"] = url.raw_host.decode("ascii")
            request.url = url.copy_with(host=str(target))
        return await super().handle_async_request(request)


def client_for(model):
    return httpx.AsyncClient(
        base_url=model.base_url + "/",
        headers={"Authorization": "Bearer " + model.key} if model.key else {},
        timeout=httpx.Timeout(150, connect=10),
        follow_redirects=False, trust_env=False,
        transport=ProviderTransport(model.base_url, model.protocol == "ollama"),
    )
