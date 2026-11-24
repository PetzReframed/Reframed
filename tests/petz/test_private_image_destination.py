import io
import json
import unittest
from urllib.error import HTTPError
from tools.shared.require_private_image import package_endpoint, require_private


class PrivateImageDestinationTests(unittest.TestCase):
    def test_repository_owner_and_encoded_package_path(self):
        self.assertEqual(package_endpoint('ghcr.io/example/game/ready','Example','Organization'),
            'https://api.github.com/orgs/example/packages/container/game%2Fready')
        for image in ['ghcr.io/other/ready','ghcr.io/example/ready:latest','ghcr.io/example/../ready','ghcr.io/example//ready','docker.io/example/ready']:
            with self.subTest(image=image),self.assertRaises(ValueError):package_endpoint(image,'example','User')

    def test_only_private_existing_container_metadata_is_accepted(self):
        def response(value):return lambda request,timeout:io.BytesIO(json.dumps(value).encode())
        for metadata in [{'visibility':'public','package_type':'container'},{'visibility':'internal','package_type':'container'},{'visibility':'private','package_type':'npm'},{}]:
            with self.subTest(metadata=metadata),self.assertRaises(ValueError):
                require_private('ghcr.io/example/ready','example','User','fixture',response(metadata))
        self.assertEqual(require_private('ghcr.io/example/ready','example','User','fixture',response({'visibility':'private','package_type':'container'})),'ghcr.io/example/ready')

    def test_a_package_that_does_not_exist_yet_is_reported_only_when_asked(self):
        def answer(code):
            def opener(request,timeout):raise HTTPError(request.full_url,code,'fixture',{},None)
            return opener
        self.assertIsNone(require_private('ghcr.io/example/ready','example','User','fixture',answer(404),missing_ok=True))
        with self.assertRaises(HTTPError):require_private('ghcr.io/example/ready','example','User','fixture',answer(404))
        for code in (401,403,500):
            with self.subTest(code=code),self.assertRaises(HTTPError):
                require_private('ghcr.io/example/ready','example','User','fixture',answer(code),missing_ok=True)


if __name__=='__main__':unittest.main()
